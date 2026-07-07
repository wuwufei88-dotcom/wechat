// pages/car-reviews/car-reviews.js - 某车的全部用户评价详情
const app = getApp()

Page({
  data: {
    carId: null,
    carName: '',
    total: 0,
    ratingBars: [],
    list: [],
    page: 1,
    loading: false,
    noMore: false
  },

  avatarDisplayUrl(avatar) {
    if (!avatar) return ''
    const raw = String(avatar).trim()
    if (!raw) return ''
    if (raw.startsWith('http')) return raw
    const base = (app.globalData.baseUrl || '').replace('/api', '') || 'http://127.0.0.1:5000'
    return base + raw
  },

  onLoad(options) {
    const carId = parseInt(options.carId, 10) || 0
    const carName = decodeURIComponent(options.carName || '')
    this.setData({ carId, carName })
    wx.setNavigationBarTitle({ title: carName ? carName + ' - 全部评价' : '全部评价' })
    this.loadReviews(true)
  },

  onPullDownRefresh() {
    this.loadReviews(true).then(() => wx.stopPullDownRefresh())
  },

  onReachBottom() {
    if (!this.data.noMore && !this.data.loading) this.loadReviews(false)
  },

  async loadReviews(reset) {
    if (this.data.loading) return
    const page = reset ? 1 : this.data.page
    this.setData({ loading: true })
    try {
      const res = await app.request({
        url: `/cars/${this.data.carId}/reviews`,
        data: { page }
      })
      if (res.code !== 200) {
        wx.showToast({ title: res.message || '加载失败', icon: 'none' })
        return
      }
      const { list = [], total = 0, ratingBars = [] } = res.data || {}
      const safeList = (list || []).map(r => ({
        ...r,
        avatar: this.avatarDisplayUrl(r.avatar) || '/assets/icons/profile.png',
        tags: Array.isArray(r.tags) ? r.tags : (r.tags ? [r.tags] : []),
        images: Array.isArray(r.images) ? r.images : (r.images ? [r.images] : [])
      }))
      const prevList = reset ? [] : (this.data.list || [])
      const nextList = prevList.concat(safeList)
      const noMore = nextList.length >= total || safeList.length === 0
      this.setData({
        list: nextList,
        total,
        ratingBars,
        page: page + 1,
        noMore,
        loading: false
      })
    } catch (e) {
      wx.showToast({ title: '网络错误', icon: 'none' })
      this.setData({ loading: false })
    }
  },

  previewImg(e) {
    const src = e.currentTarget.dataset.src
    const list = (this.data.list || []).flatMap(r => Array.isArray(r.images) ? r.images : [])
    wx.previewImage({ current: src, urls: list.length ? list : [src] })
  }
})
