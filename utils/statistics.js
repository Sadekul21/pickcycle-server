import Payment from '../models/Payment.js'
import PickupRequest from '../models/PickupRequest.js'

const timezone = 'Asia/Kuala_Lumpur'

const round = (field) => ({ $round: [field, 2] })

export const getMonths = (count) => {
  const [year, month] = new Date()
    .toLocaleDateString('en-CA', { timeZone: timezone })
    .split('-')
    .map(Number)

  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(year, month - count + index, 1)).toISOString().slice(0, 7)
  )
}

export const getMonthStart = (month) => new Date(`${month}-01T00:00:00+08:00`)

const getMonthOf = (field) => ({
  $dateToString: { format: '%Y-%m', date: field, timezone },
})

const sumItems = (field, material) => ({
  $sum: material
    ? {
        $map: {
          input: {
            $filter: {
              input: '$items',
              as: 'item',
              cond: { $eq: ['$$item.category', material] },
            },
          },
          as: 'item',
          in: `$$item.${field}`,
        },
      }
    : `$items.${field}`,
})

export const getStatusCounts = (match) =>
  PickupRequest.aggregate([
    { $match: match },
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $project: { _id: 0, status: '$_id', count: 1 } },
  ])

export const getTotals = async (match, material) => {
  const [totals] = await PickupRequest.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        weight: { $sum: sumItems('actualWeight', material) },
        recycled: { $sum: sumItems('recyclableWeight', material) },
        notRecycled: { $sum: sumItems('nonRecyclableWeight', material) },
        paid: {
          $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, '$finalFee', 0] },
        },
      },
    },
    {
      $project: {
        _id: 0,
        weight: round('$weight'),
        recycled: round('$recycled'),
        notRecycled: round('$notRecycled'),
        paid: round('$paid'),
      },
    },
  ])
  return totals || { weight: 0, recycled: 0, notRecycled: 0, paid: 0 }
}

export const getMonthlyCollections = async (match, months, material) => {
  const rows = await PickupRequest.aggregate([
    { $match: { ...match, collectedAt: { $gte: getMonthStart(months[0]) } } },
    {
      $group: {
        _id: getMonthOf('$collectedAt'),
        collections: { $sum: 1 },
        weight: { $sum: sumItems('actualWeight', material) },
      },
    },
    { $project: { collections: 1, weight: round('$weight') } },
  ])

  return months.map((month) => {
    const row = rows.find(({ _id }) => _id === month)
    return { month, collections: row?.collections || 0, weight: row?.weight || 0 }
  })
}

export const getMonthlyRequests = async (match, months) => {
  const rows = await PickupRequest.aggregate([
    { $match: { ...match, createdAt: { $gte: getMonthStart(months[0]) } } },
    { $group: { _id: getMonthOf('$createdAt'), count: { $sum: 1 } } },
  ])

  return months.map((month) => ({
    month,
    count: rows.find(({ _id }) => _id === month)?.count || 0,
  }))
}

export const getMonthlyRevenue = async (months, area, material) => {
  const materialFee = {
    $sum: {
      $map: {
        input: {
          $filter: {
            input: '$request.items',
            as: 'item',
            cond: { $eq: ['$$item.category', material] },
          },
        },
        as: 'item',
        in: round({ $multiply: ['$$item.actualWeight', '$$item.pricePerKg'] }),
      },
    },
  }

  const rows = await Payment.aggregate([
    { $match: { status: 'PAID', paidAt: { $gte: getMonthStart(months[0]) } } },
    {
      $lookup: {
        from: 'pickuprequests',
        localField: 'request',
        foreignField: '_id',
        as: 'request',
      },
    },
    { $unwind: '$request' },
    { $match: area ? { 'request.area.id': area } : {} },
    {
      $group: {
        _id: getMonthOf('$paidAt'),
        revenue: { $sum: material ? materialFee : '$amount' },
      },
    },
    { $project: { revenue: round('$revenue') } },
  ])

  return months.map((month) => ({
    month,
    revenue: rows.find(({ _id }) => _id === month)?.revenue || 0,
  }))
}

export const getCategoryWeights = (match) =>
  PickupRequest.aggregate([
    { $match: match },
    { $unwind: '$items' },
    { $match: { 'items.actualWeight': { $gt: 0 } } },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: '$items.category',
        name: { $last: '$items.name' },
        weight: { $sum: '$items.actualWeight' },
      },
    },
    { $project: { _id: 0, name: 1, weight: round('$weight') } },
    { $sort: { weight: -1, name: 1 } },
  ])

export const getAreaStats = (match, material) =>
  PickupRequest.aggregate([
    { $match: match },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: '$area.id',
        name: { $last: '$area.name' },
        pickups: { $sum: 1 },
        weight: { $sum: sumItems('actualWeight', material) },
      },
    },
    { $project: { _id: 0, name: 1, pickups: 1, weight: round('$weight') } },
    { $sort: { weight: -1, name: 1 } },
  ])

export const getCenterStats = (match, material) =>
  PickupRequest.aggregate([
    { $match: match },
    { $unwind: '$items' },
    {
      $match: {
        'items.recyclingCenterId': { $ne: null },
        ...(material && { 'items.category': material }),
      },
    },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: '$items.recyclingCenterId',
        name: { $last: '$items.recyclingCenter' },
        received: { $sum: '$items.actualWeight' },
        recycled: { $sum: '$items.recyclableWeight' },
      },
    },
    {
      $project: {
        _id: 0,
        name: 1,
        received: round('$received'),
        recycled: round('$recycled'),
      },
    },
    { $sort: { received: -1, name: 1 } },
  ])
