/**
 * 商家 logo：用该商家旗下第一辆车的首图（images/cars 下 {车ID}-1.jpg）
 * 约定：商家 1 首车 1，商家 2 首车 3，商家 3 首车 5，商家 4 首车 7，商家 5 首车 9
 */
const CAR_BASE = '/images/merchants/'

function getMerchantLogoUrl(id) {
  if (id == null || id === '') return ''
  const n = Number(id)
  if (isNaN(n)) return ''
  return CAR_BASE + n + '-1.jpg'
}

module.exports = {
  getMerchantLogoUrl
}
