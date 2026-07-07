// pages/car-detail/car-detail.js
const app = getApp()
const { getCarImages } = require('../../utils/carImages.js')
const { getMerchantLogoUrl } = require('../../utils/merchantImages.js')

Page({
  data: {
    car: {
      id: null,
      name: '',
      price: 0,
      originPrice: null,
      discount: null,
      stock: 0,
      orders: 0,
      rating: 5,
      reviewCount: 0,
      images: ['/images/cars/1-1.jpg'],
      tags: [],
      params: [],
      notices: [],
      merchantId: null,
      merchantLogo: '/images/cars/1-1.jpg',
      merchantName: '',
      merchantAddr: '',
      merchantType: '',
      merchantRating: 0
    },
    isFav: false,
    imgIndex: 0,
    reviews: [],
    ratingBars: [],
    statusBarHeight: 44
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
    const sys = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: sys.statusBarHeight })
    this.carId = parseInt(options.id) || 1
    this.loadDetail()
    this.loadReviews()
    this.checkFav()
  },

  async loadDetail() {
    try {
      const res = await app.request({ url: `/cars/${this.carId}` })
      if (res.code === 200) {
        const raw = res.data || {}
        const baseImages = getCarImages(raw.id || this.carId)
        const fallbackParams = [
          { label: '座位数', val: raw.seats ? `${raw.seats}座` : '-' },
          { label: '动力', val: raw.fuel || '-' },
          { label: '年款', val: raw.year || '-' },
          { label: '排量', val: raw.displacement || '-' }
        ]
        const params = (Array.isArray(raw.params) && raw.params.length ? raw.params : fallbackParams).map(p => {
          if (!p) return { label: '-', val: '-' }
          const label = p.label || p.name || '-'
          let val = p.val || p.value || ''
          if (label === '排量') {
            if (!val || val === '排量') val = raw.displacement || '-'
            if (val === '排量') val = '-'
          }
          if (!val) val = '-'
          return { label, val }
        })
        const car = {
          ...raw,
          images: baseImages,
          tags: Array.isArray(raw.tags) ? raw.tags : (raw.tags ? [raw.tags] : []),
          params,
          notices: Array.isArray(raw.notices) ? raw.notices : [],
          merchantId: raw.merchantId != null ? raw.merchantId : raw.merchant_id,
          merchantLogo: getMerchantLogoUrl(raw.merchantId ?? raw.merchant_id) || '/images/cars/1-1.jpg',
          merchantName: raw.merchantName || '',
          merchantAddr: raw.merchantAddr || '',
          merchantType: raw.merchantType || '',
          merchantRating: raw.merchantRating ?? 0,
          reviewCount: raw.reviewCount ?? 0,
          orders: raw.orders ?? 0,
          rating: raw.rating ?? 5,
          stock: raw.stock ?? 0,
          originPrice: raw.originPrice ?? raw.origin_price ?? null,
          price: raw.price ?? 0
        }
        this.setData({ car })
        wx.setNavigationBarTitle({ title: car.name })
      } else {
        wx.showToast({ title: res.message || '车辆详情加载失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '网络错误，请稍后重试', icon: 'none' })
    }
  },

  async loadReviews() {
    try {
      const res = await app.request({ url: `/cars/${this.carId}/reviews` })
      if (res.code === 200) {
        const { list, ratingBars } = res.data || {}
        const defaultAvatar = '/assets/icons/profile.png'
        const reviews = (list || []).map(r => ({
          ...r,
          avatar: this.avatarDisplayUrl(r.avatar) || defaultAvatar
        }))
        this.setData({
          reviews,
          ratingBars: ratingBars || []
        })
      }
    } catch (e) {
      // 静默失败，避免影响主流程
    }
  },

  checkFav() {
    const favs = wx.getStorageSync('favCars') || []
    this.setData({ isFav: favs.includes(this.carId) })
  },

  onImgChange(e) {
    this.setData({ imgIndex: e.detail.current })
  },

  previewImg(e) {
    wx.previewImage({
      current: e.currentTarget.dataset.src,
      urls: this.data.car.images
    })
  },

  previewReviewImg(e) {
    const src = e.currentTarget.dataset.src
    // 从当前所有评价里收集所有图片，作为预览列表，避免在 dataset 中传递数组
    const urls = (this.data.reviews || [])
      .flatMap(r => Array.isArray(r.images) ? r.images : [])
    wx.previewImage({
      current: src,
      urls: urls.length ? urls : [src]
    })
  },

  toggleFav() {
    let favs = wx.getStorageSync('favCars') || []
    const isFav = !this.data.isFav
    if (isFav) favs.push(this.carId)
    else favs = favs.filter(id => id !== this.carId)
    wx.setStorageSync('favCars', favs)
    this.setData({ isFav })
    wx.showToast({ title: isFav ? '已收藏' : '已取消收藏', icon: 'success' })
  },

  addToCart() {
    const { car } = this.data
    const normalized = {
      ...car,
      imageUrl: (car.images && car.images[0]) ? car.images[0] : '/images/cars/1-1.jpg'
    }
    let cart = wx.getStorageSync('cart') || []
    const idx = cart.findIndex(c => c.id === normalized.id)
    if (idx >= 0) {
      const q = parseInt(cart[idx].quantity, 10) || 1
      cart[idx].quantity = q + 1
    } else {
      cart.push({ ...normalized, quantity: 1, days: 1 })
    }
    wx.setStorageSync('cart', cart)
    app.updateCartCount()
    wx.showToast({ title: '已加入购物车', icon: 'success' })
  },

  rentNow() {
    const { car } = this.data
    const item = { ...car, quantity: 1, days: 1 }
    wx.setStorageSync('buyNow', [item])
    wx.navigateTo({ url: '/pages/order/order-confirm?from=now' })
  },

  goMerchant() {
    const car = this.data.car
    const merchantId = car.merchantId
    if (merchantId == null || merchantId === '') {
      wx.showToast({ title: '暂无商家信息', icon: 'none' })
      return
    }
    const name = car.merchantName || ''
    wx.navigateTo({
      url: `/pages/merchant-detail/merchant-detail?id=${merchantId}&name=${encodeURIComponent(name)}`
    })
  },

  goAllReviews() {
    const carId = this.carId
    const carName = (this.data.car && this.data.car.name) ? encodeURIComponent(this.data.car.name) : ''
    wx.navigateTo({
      url: '/pages/car-reviews/car-reviews?carId=' + carId + (carName ? '&carName=' + carName : '')
    })
  },

  goAiConsult() {
    wx.navigateTo({ url: `/pages/ai-chat/ai-chat?carName=${this.data.car.name}` })
  },

  callMerchant() {
    wx.makePhoneCall({ phoneNumber: this.data.car.merchantPhone })
  },

  onShare() {
    wx.showActionSheet({
      itemList: ['分享给朋友', '生成海报'],
      success: (res) => {
        if (res.tapIndex === 0) wx.showToast({ title: '请点击右上角分享', icon: 'none' })
      }
    })
  },

  onMerchantLogoError(e) {
    const id = e.currentTarget.dataset.id
    const logoUrl = getMerchantLogoUrl(id)
    this.setData({ car: { ...this.data.car, merchantLogo: logoUrl } })
  },

  goBack() {
    wx.navigateBack()
  },

  onShareAppMessage() {
    return {
      title: `${this.data.car.name} | ¥${this.data.car.price}/天`,
      path: `/pages/car-detail/car-detail?id=${this.carId}`
    }
  }
})