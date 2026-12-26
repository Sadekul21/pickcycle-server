export const roundMoney = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100

export const getFinalFee = (items) => {
  const total = items.reduce(
    (sum, item) => sum + roundMoney(item.actualWeight * item.pricePerKg),
    0
  )
  return roundMoney(total)
}
