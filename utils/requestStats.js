const openStatuses = ['APPROVED', 'SCHEDULED', 'COLLECTED', 'AWAITING_PAYMENT', 'PAID']

export const countStatus = (requests, status) =>
  requests.filter((request) => request.status === status).length

export const countOpen = (requests) =>
  requests.filter((request) => openStatuses.includes(request.status)).length

export const getCollectedWeight = (requests) =>
  requests
    .flatMap((request) => request.items)
    .reduce((total, item) => total + (item.actualWeight || 0), 0)

export const getTotalPaid = (requests) =>
  requests
    .filter((request) => request.paymentStatus === 'PAID')
    .reduce((total, request) => total + (request.finalFee || 0), 0)
