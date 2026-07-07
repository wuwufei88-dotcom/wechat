// app.js
App({
  globalData: {
    userInfo: null,
    token: null,
    cartCount: 0,
    cartUnread: 0,
    // 后端接口地址，联调时修改此处
    baseUrl: 'http://127.0.0.1:5000/api'
  },

  onLaunch() {
    const token = wx.getStorageSync('token')
    const userInfo = wx.getStorageSync('userInfo')
    if (token) {
      this.globalData.token = token
      this.globalData.userInfo = userInfo
    }
    this.updateCartCount()
    this.updateCartUnreadBadge()
  },

  _userScopedKey(base) {
    const user = wx.getStorageSync('userInfo') || {}
    const uid = user.id || user.userId || user.phone || 'guest'
    return `${base}_${uid}`
  },

  // 更新购物车角标
  updateCartCount() {
    const cart = wx.getStorageSync('cart') || []
    const count = cart.reduce((sum, item) => sum + (parseInt(item.quantity, 10) || 1), 0)
    this.globalData.cartCount = count
    this.updateCartUnreadBadge()
  },

  updateCartUnreadBadge() {
    const total = this.globalData.cartCount || 0
    const seenKey = this._userScopedKey('cart_seen_total')
    const seenTotal = parseInt(wx.getStorageSync(seenKey) || 0, 10) || 0
    const unread = Math.max(0, total - seenTotal)
    this.globalData.cartUnread = unread
    if (unread > 0) wx.setTabBarBadge({ index: 2, text: String(unread) })
    else wx.removeTabBarBadge({ index: 2 })
  },

  markCartSeen() {
    const total = this.globalData.cartCount || 0
    const seenKey = this._userScopedKey('cart_seen_total')
    wx.setStorageSync(seenKey, total)
    this.updateCartUnreadBadge()
  },

  // 通用请求封装
  request(options) {
    const token = this.globalData.token
    return new Promise((resolve, reject) => {
      wx.request({
        url: this.globalData.baseUrl + options.url,
        method: options.method || 'GET',
        data: options.data || {},
        header: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(res.data)
          } else if (res.statusCode === 401) {
            wx.removeStorageSync('token')
            wx.removeStorageSync('userInfo')
            wx.reLaunch({ url: '/pages/login/login' })
            reject(new Error('未授权'))
          } else {
            reject(res.data)
          }
        },
        fail: reject
      })
    })
  }
})