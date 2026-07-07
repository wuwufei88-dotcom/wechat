/**
 * 车辆图片路径：所有车图放在 images/cars/，命名  id.jpg（单张）或 id-1.jpg、id-2.jpg（多张）
 */
const BASE = '/images/cars/'

/** 列表用首图：id-1.jpg，无多张时用 id.jpg */
function getCarImageUrl(id) {
  if (id == null || id === '') return ''
  const n = Number(id)
  if (isNaN(n)) return ''
  return BASE + n + '-1.jpg'
}

/** 详情轮播用：最多 3 张，id-1 / id-2 / id-3，缺的用 id-1 占位 */
function getCarImages(id, count = 3) {
  if (id == null || id === '') return []
  const n = Number(id)
  if (isNaN(n)) return []
  const list = []
  for (let i = 1; i <= count; i++) {
    list.push(BASE + n + '-' + i + '.jpg')
  }
  return list
}

module.exports = {
  getCarImageUrl,
  getCarImages
}
