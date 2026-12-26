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

const getMonthStart = (month) => new Date(`${month}-01T00:00:00+08:00`)

export const getStatusCounts = (match) =>
  PickupRequest.aggregate([
    { $match: match },
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $project: { _id: 0, status: '$_id', count: 1 } },
  ])

export const getTotals = async (match) => {
  const [totals] = await PickupRequest.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        weight: { $sum: { $sum: '$items.actualWeight' } },
        paid: {
          $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, '$finalFee', 0] },
        },
      },
    },
    { $project: { _id: 0, weight: round('$weight'), paid: round('$paid') } },
  ])
  return totals || { weight: 0, paid: 0 }
}

export const getMonthlyCollections = async (match, months) => {
  const rows = await PickupRequest.aggregate([
    { $match: { ...match, collectedAt: { $gte: getMonthStart(months[0]) } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$collectedAt', timezone } },
        collections: { $sum: 1 },
        weight: { $sum: { $sum: '$items.actualWeight' } },
      },
    },
    { $project: { collections: 1, weight: round('$weight') } },
  ])

  return months.map((month) => {
    const row = rows.find(({ _id }) => _id === month)
    return { month, collections: row?.collections || 0, weight: row?.weight || 0 }
  })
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
