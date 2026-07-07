// pages/index/index.js
const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')
const { getMerchantLogoUrl } = require('../../utils/merchantImages.js')

Page({
  data: {
    banners: [
      { id: 1, carId: 1, imageUrl: '/images/cars/1-1.jpg', title: '限时特惠' },
      { id: 2, carId: 2, imageUrl: '/images/cars/2-1.jpg', title: '新车上架' },
      { id: 3, carId: 3, imageUrl: '/images/cars/3-1.jpg', title: '暑期活动' }
    ],
    notices: [
      { id: 1, content: '🎉 夏季特惠：豪华车系8折起，限时3天！' },
      { id: 2, content: '📌 温馨提示：取车时请携带有效驾照和身份证' },
      { id: 3, content: '🆕 新增50辆特斯拉Model 3，支持自动驾驶' }
    ],
    carCategories: [
      { id: 0, name: '全部' },
      { id: 1, name: '经济型' },
      { id: 2, name: '豪华型' },
      { id: 3, name: 'SUV' },
      { id: 4, name: '商务型' },
      { id: 5, name: '新能源' }
    ],
    activeCate: 0,
	realName: '',
    hotCars: [
      { id: 1, name: '宝马5系', imageUrl: getCarImageUrl(1), price: 688, tags: ['豪华', '商务'], merchantName: '豪驰租车', orders: 328, isFav: false },
      { id: 2, name: '特斯拉Model3', imageUrl: getCarImageUrl(2), price: 468, tags: ['新能源', '智能'], merchantName: '新能源之家', orders: 512, isFav: false },
      { id: 3, name: '奔驰C级', imageUrl: getCarImageUrl(3), price: 588, tags: ['豪华', '舒适'], merchantName: '豪驰租车', orders: 288, isFav: false },
      { id: 4, name: '丰田汉兰达', imageUrl: getCarImageUrl(4), price: 398, tags: ['SUV', '家用'], merchantName: '惠民租车', orders: 196, isFav: false }
    ],
    merchants: [
      { id: 1, name: '豪驰租车', logo: getMerchantLogoUrl(1), type: '豪华车', rating: 4.9, address: '北京市朝阳区建国路88号', carCount: 42, isFav: false },
      { id: 2, name: '新能源之家', logo: getMerchantLogoUrl(2), type: '新能源', rating: 4.8, address: '北京市海淀区中关村大街1号', carCount: 28, isFav: false },
      { id: 3, name: '惠民租车', logo: getMerchantLogoUrl(3), type: '经济型', rating: 4.7, address: '北京市西城区西单北大街120号', carCount: 56, isFav: false }
    ],
    recommendCars: [
      { id: 2, name: '特斯拉Model3', imageUrl: getCarImageUrl(2), price: 468, reason: '智能科技，续航无忧' },
      { id: 3, name: '奔驰C级', imageUrl: getCarImageUrl(3), price: 588, reason: '商务出行首选' }
    ],
    showAllMerchants: false,
    displayMerchants: [],
    page: 1,
    loading: false
  },

  onLoad() {
    this.checkLogin()
    this.setData({ displayMerchants: this.data.merchants.slice(0, 3) })
    this.loadData()
  },

  onShow() {
    app.updateCartCount()
    this.syncFavFlags()
  },

  syncFavFlags() {
    const favCarIds = wx.getStorageSync('favCars') || []
    const favMerchantIds = wx.getStorageSync('favMerchants') || []

    const hotCars = (this.data.hotCars || []).map(c => ({
      ...c,
      isFav: favCarIds.includes(c.id)
    }))

    const merchants = (this.data.merchants || []).map(m => ({
      ...m,
      isFav: favMerchantIds.includes(m.id)
    }))

    this.setData({
      hotCars,
      merchants,
      displayMerchants: this.data.showAllMerchants ? merchants : merchants.slice(0, 3)
    })
  },

  onPullDownRefresh() {
    this.loadData().then(() => wx.stopPullDownRefresh())
  },

  checkLogin() {
    const token = wx.getStorageSync('token')
    if (!token) {
      wx.redirectTo({ url: '/pages/login/login' })
    }
  },

  async loadData() {
    await Promise.all([
      this.loadHotCars(),
      this.loadMerchants(),
      this.loadRecommend(),
	  this.loadNotices()
    ])
  },

  async loadHotCars() {
    try {
      const res = await app.request({
        url: '/cars',
        data: { tag: this.data.realName, hot: 1, page: 1, pageSize: 8 }
      })
      if (res.code === 200 && (res.data && res.data.list).length) {
        const favCarIds = wx.getStorageSync('favCars') || []
        const raw = res.data.list
        const hotCars = raw.map(item => ({
          id: item.id,
		  merchantId:item.merchantId,
          name: item.name || '车型',
          price: item.price || 0,
          orders: item.orders || 0,
          merchantName: item.merchantName || '',
          isFav: favCarIds.includes(item.id),
          tags: Array.isArray(item.tags) ? item.tags : (item.tags ? [item.tags] : []),
          imageUrl: getCarImageUrl(item.id)
        }))
        this.setData({ hotCars })
      }
    } catch (e) {}
  },

  async loadMerchants() {
    try {
      const res = await app.request({ url: '/users/merchants' })
      if (res.code === 200 && (res.data && res.data.length)) {
        const favMerchantIds = wx.getStorageSync('favMerchants') || []
        const merchants = res.data.map(m => ({
          ...m,
          logo: getMerchantLogoUrl(m.id),
          isFav: favMerchantIds.includes(m.id)
        }))
        this.setData({
          merchants,
          displayMerchants: this.data.showAllMerchants ? merchants : merchants.slice(0, 3)
        })
      }
    } catch (e) {}
  },
  
  async loadNotices() {
    try {
      // 请求后端公告接口
      const res = await app.request({ 
        url: '/cars/announcements', 
        method: 'GET' 
      })
      
      // 接口返回成功 & 有数据
      if (res.code === 200 && res.data && res.data.length) {
        // 格式和你原有 notices 完全一致：id + content
        const notices = res.data.map(item => ({
          id: item.id,
          content: item.content
        }))
        // 赋值到页面 data
        this.setData({ notices })
      }
    } catch (e) {
      console.error('加载公告失败', e)
    }
  },
  
  async loadRecommend() {
    try {
      const res = await app.request({ url: '/ai/recommend', method: 'POST', data: {} })
      if (res.code === 200 && (res.data && res.data.length)) {
        const recommendCars = res.data.map(item => ({
          id: item.id,
		  merchantId:item.merchantId,
          name: item.name || '车型',
          price: item.price || 0,
          reason: item.reason || '为您推荐',
          imageUrl: getCarImageUrl(item.id)
        }))
        this.setData({ recommendCars })
      }
    } catch (e) {}
  },

  async refreshRecommend() {
    wx.showLoading({ title: '刷新中...' })
    try {
      await this.loadRecommend()
      wx.showToast({ title: '已刷新', icon: 'success' })
    } finally {
      wx.hideLoading()
    }
  },

  onCateChange(e) {
	const map={
		'全部':'全部',
		'豪华型':'豪华',
		'SUV':'SUV',
		'商务型':'商务',
		'新能源':'新能源',
		'经济型':'经济'
	} 
	// 拿到页面传的 name
	const name = e.currentTarget.dataset.name
	// 映射成真正要传给后端的 tag
	const realName = map[name]
    this.setData({ activeCate: e.currentTarget.dataset.id, realName})
    this.loadHotCars()
  },

  onBannerTap(e) {
    const item = e.currentTarget.dataset.item
    // 轮播图 id 对应车辆 id，点击跳转车辆详情页
    const carId = item.carId != null ? item.carId : item.id
    if (carId) {
      wx.navigateTo({ url: `/pages/car-detail/car-detail?id=${carId}` })
    }
  },

  goSearch() {
    const app = getApp()
    app.globalData.focusCarListSearch = true
    wx.switchTab({ url: '/pages/car-list/car-list' })
  },

  goAiChat() {
    wx.navigateTo({ url: '/pages/ai-chat/ai-chat' })
  },

  goCarList() {
    wx.switchTab({ url: '/pages/car-list/car-list' })
  },

  goCarDetail(e) {
    wx.navigateTo({ url: `/pages/car-detail/car-detail?id=${e.currentTarget.dataset.id}` })
  },

  goMerchant(e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name || ''
    if (!id) return
    wx.navigateTo({
      url: `/pages/merchant-detail/merchant-detail?id=${id}&name=${encodeURIComponent(name)}`
    })
  },

  goMerchantList() {
    const { merchants, showAllMerchants } = this.data
    this.setData({
      showAllMerchants: !showAllMerchants,
      displayMerchants: showAllMerchants ? merchants.slice(0, 3) : merchants
    })
  },

  goNoticeList() {
    wx.showModal({ title: '平台公告', content: this.data.notices.map(n => n.content).join('\n\n'), showCancel: false })
  },

  // 收藏车辆
  async toggleFav(e) {
    const id = Number(e.currentTarget.dataset.id)
    if (!id) return

    let favCarIds = wx.getStorageSync('favCars') || []
    const already = favCarIds.includes(id)
    favCarIds = already ? favCarIds.filter(i => i !== id) : [...favCarIds, id]
    wx.setStorageSync('favCars', favCarIds)

    const hotCars = (this.data.hotCars || []).map(c => c.id === id ? { ...c, isFav: !already } : c)
    this.setData({ hotCars })
    wx.showToast({ title: already ? '已取消收藏' : '已收藏', icon: 'success' })
  },

  // 收藏商家
  toggleMerchantFav(e) {
    const id = Number(e.currentTarget.dataset.id)
    if (!id) return

    let favMerchantIds = wx.getStorageSync('favMerchants') || []
    const already = favMerchantIds.includes(id)
    favMerchantIds = already ? favMerchantIds.filter(i => i !== id) : [...favMerchantIds, id]
    wx.setStorageSync('favMerchants', favMerchantIds)

    const merchants = (this.data.merchants || []).map(m => m.id === id ? { ...m, isFav: !already } : m)
    this.setData({
      merchants,
      displayMerchants: this.data.showAllMerchants ? merchants : merchants.slice(0, 3)
    })
    wx.showToast({ title: already ? '已取消收藏' : '已收藏', icon: 'success' })
  },

  // 加入购物车
  addToCart(e) {
    const item = e.currentTarget.dataset.item
    const merchantMap = {
      '豪驰租车': 1,
      '新能源之家': 2,
      '惠民租车': 3,
      '畅行租车': 4,
      '快捷租车': 5
    }
    const merchantId = item.merchantId || item.merchant_id || merchantMap[item.merchantName] || 0
    const normalized = {
      ...item,
      merchantId,
      merchantLogo: item.merchantLogo || getMerchantLogoUrl(merchantId),
      merchantName: item.merchantName || '未知商家'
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
  }
})
