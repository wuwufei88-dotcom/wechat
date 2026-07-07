// pages/merchant-detail/merchant-detail.js
const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')
const { getMerchantLogoUrl } = require('../../utils/merchantImages.js')

Page({
  data: {
    merchantId: null,
    merchant: null,
    carList: [],
    loading: true,
    loadingCars: true
  },

  onLoad(options) {
    const id = options.id ? parseInt(options.id, 10) : 0
    const name = options.name ? decodeURIComponent(options.name) : ''
    if (name) {
      wx.setNavigationBarTitle({ title: name + ' - 在售车型' })
    }
    this.setData({ merchantId: id })
    this.loadMerchant(id)
    this.loadCars(id)
  },

  onShow() {
    // 从本地收藏同步爱心状态（避免返回后变白）
    const id = Number(this.data.merchantId)
    if (!id) return
    const favMerchantIds = wx.getStorageSync('favMerchants') || []
    const merchant = this.data.merchant
    if (merchant && merchant.id === id) {
      this.setData({ merchant: { ...merchant, isFav: favMerchantIds.includes(id) } })
    }
  },

  async loadMerchant(id) {
    if (!id) {
      this.setData({ loading: false })
      return
    }
    try {
      const res = await app.request({ url: '/users/merchants' })
      if (res.code === 200 && (res.data && res.data.length)) {
        const m = res.data.find(item => item.id === id)
        const favMerchantIds = wx.getStorageSync('favMerchants') || []
        const merchant = m ? {
          ...m,
          logo: getMerchantLogoUrl(m.id),
          isFav: favMerchantIds.includes(m.id)
        } : null
        this.setData({ merchant, loading: false })
      } else {
        this.setData({ loading: false })
      }
    } catch (e) {
      this.setData({ loading: false })
    }
  },

  async loadCars(merchantId) {
    if (!merchantId) {
      this.setData({ loadingCars: false })
      return
    }
    this.setData({ loadingCars: true })
    try {
      const res = await app.request({
        url: '/cars',
        data: { merchantId, page: 1, pageSize: 50 }
      })
      if (res.code === 200) {
        const raw = (res.data && res.data.list) || []
        const carList = raw.map(item => ({
          ...item,
          imageUrl: getCarImageUrl(item.id),
          tags: Array.isArray(item.tags) ? item.tags : (item.tags ? [item.tags] : []),
          merchantName: item.merchantName || ''
        }))
        this.setData({ carList, loadingCars: false })
      } else {
        this.setData({ loadingCars: false })
      }
    } catch (e) {
      this.setData({ loadingCars: false })
      wx.showToast({ title: '车辆加载失败', icon: 'none' })
    }
  },

  goCarDetail(e) {
    const id = e.currentTarget.dataset.id
    if (id) {
      wx.navigateTo({ url: `/pages/car-detail/car-detail?id=${id}` })
    }
  },

  toggleMerchantFav(e) {
    const id = Number(e.currentTarget.dataset.id)
    const merchant = this.data.merchant
    if (!merchant || merchant.id !== id) return

    let favMerchantIds = wx.getStorageSync('favMerchants') || []
    const already = favMerchantIds.includes(id)
    favMerchantIds = already ? favMerchantIds.filter(i => i !== id) : [...favMerchantIds, id]
    wx.setStorageSync('favMerchants', favMerchantIds)

    this.setData({
      merchant: { ...merchant, isFav: !already }
    })
    wx.showToast({
      title: already ? '已取消收藏' : '已收藏',
      icon: 'success'
    })
  }
})
