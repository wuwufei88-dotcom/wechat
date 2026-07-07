// pages/favorites/favorites.js
const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')
const { getMerchantLogoUrl } = require('../../utils/merchantImages.js')

Page({
  data: { activeTab: 'car', favCars: [], favMerchants: [] },

  onShow() { this.loadFavs() },

  async loadFavs() {
    const favCarIds = wx.getStorageSync('favCars') || []
    const favMerchantIds = wx.getStorageSync('favMerchants') || []

    let favCars = []
    if (favCarIds.length) {
      const tasks = favCarIds.map(id =>
        app.request({ url: `/cars/${id}` })
          .then(res => (res.code === 200 ? res.data : null))
          .catch(() => null)
      )
      const results = await Promise.all(tasks)
      favCars = (results.filter(Boolean) || []).map(c => ({
        ...c,
        imageUrl: getCarImageUrl(c.id)
      }))
    }

    // 商家信息统一从 /users/merchants 拉取，再按ID过滤
    let favMerchants = []
    if (favMerchantIds.length) {
      try {
        const res = await app.request({ url: '/users/merchants' })
        if (res.code === 200) {
          const all = res.data || []
          favMerchants = all
            .filter(m => favMerchantIds.includes(m.id))
            .map(m => ({
              ...m,
              // 与首页/商家详情一致：用本地图片规则生成可用头像
              logo: getMerchantLogoUrl(m.id) || m.logo || ''
            }))
        }
      } catch (e) {
        // 忽略错误，保持为空列表
      }
    }

    this.setData({ favCars, favMerchants })
  },

  switchTab(e) { this.setData({ activeTab: e.currentTarget.dataset.val }) },

  removeFavCar(e) {
    const id = Number(e.currentTarget.dataset.id)
    if (!id) return
    let ids = wx.getStorageSync('favCars') || []
    ids = ids.filter(i => i !== id)
    wx.setStorageSync('favCars', ids)
    this.loadFavs()
    wx.showToast({ title: '已取消收藏', icon: 'success' })
  },

  removeFavMerchant(e) {
    const id = Number(e.currentTarget.dataset.id)
    if (!id) return
    let ids = wx.getStorageSync('favMerchants') || []
    ids = ids.filter(i => i !== id)
    wx.setStorageSync('favMerchants', ids)
    this.loadFavs()
  },

  goCarDetail(e) {
    wx.navigateTo({ url: `/pages/car-detail/car-detail?id=${e.currentTarget.dataset.id}` })
  },

  goCarList() { wx.switchTab({ url: '/pages/car-list/car-list' }) },

  addCart(e) {
    const item = e.currentTarget.dataset.item
    let cart = wx.getStorageSync('cart') || []
    const idx = cart.findIndex(c => c.id === item.id)
    if (idx >= 0) {
      const q = parseInt(cart[idx].quantity, 10) || 1
      cart[idx].quantity = q + 1
    } else {
      cart.push({ ...item, quantity: 1, days: 1 })
    }
    wx.setStorageSync('cart', cart)
    app.updateCartCount()
    wx.showToast({ title: '已加入购物车', icon: 'success' })
  }
})