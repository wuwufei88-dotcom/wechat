// pages/profile/profile.js
const app = getApp()

function avatarDisplayUrl(avatar) {
  if (!avatar) return ''
  if (typeof avatar === 'string' && avatar.startsWith('http')) return avatar
  const base = (app.globalData.baseUrl || '').replace('/api', '') || 'http://127.0.0.1:5000'
  return base + (avatar || '')
}

Page({
  data: {
    userInfo: {},
    avatarUrl: '',
    stats: { totalOrders: 0, favCars: 0, reviews: 0 },
    orderEntries: [
      { val: 'unpaid', iconPath: '/assets/icons/order-unpaid.png', label: '待支付', count: 0 },
      { val: 'paid',   iconPath: '/assets/icons/order-paid.png', label: '待取车', count: 0 },
      { val: 'using',  iconPath: '/assets/icons/order-using.png', label: '使用中', count: 0 },
      { val: 'done',   iconPath: '/assets/icons/order-done.png', label: '已完成', count: 0 }
    ],
    menuItems: [
      { id: 1, iconPath: '/assets/icons/menu-address.png', name: '地址管理', bgColor: '#e8f4ff', action: 'address' },
      { id: 2, iconPath: '/assets/icons/menu-favorites.png', name: '我的收藏', bgColor: '#fff0f0', action: 'favorites' },
      { id: 3, iconPath: '/assets/icons/menu-reviews.png', name: '评价中心', bgColor: '#fffbe6', action: 'reviews' },
      { id: 4, iconPath: '/assets/icons/menu-ai.png', name: 'AI对话记录', bgColor: '#f0e6ff', action: 'ai' },
      { id: 5, iconPath: '/assets/icons/menu-recharge.png', name: '账户充值', bgColor: '#e6fff0', action: 'recharge' },
      { id: 6, iconPath: '/assets/icons/menu-coupon.png', name: '我的优惠券', bgColor: '#fff7e6', action: 'coupon' }
    ],
    settingItems: [
      { id: 7,  iconPath: '/assets/icons/menu-notify.png', name: '消息通知', bgColor: '#e8f4ff', action: 'notify', type: 'switch', checked: true },
      { id: 8,  iconPath: '/assets/icons/menu-security.png', name: '账号安全', bgColor: '#f0f0ff', action: 'security' },
      { id: 9,  iconPath: '/assets/icons/menu-service.png', name: '联系客服', bgColor: '#f0fff0', action: 'service' },
      { id: 10, iconPath: '/assets/icons/menu-about.png', name: '关于我们', bgColor: '#f5f5f5', action: 'about' }
    ]
  },

  onShow() {
    this.loadUserInfo()
    this.loadStats()
  },

  userScopedKey(base) {
    const user = wx.getStorageSync('userInfo') || {}
    const uid = user.id || user.userId || user.phone || 'guest'
    return `${base}_${uid}`
  },

  onPullDownRefresh() {
    Promise.all([this.loadUserInfo(), this.loadStats()]).finally(() => {
      wx.stopPullDownRefresh()
    })
  },

  async loadUserInfo() {
    const cached = wx.getStorageSync('userInfo') || {}
    if (Object.keys(cached).length) {
      this.setData({
        userInfo: cached,
        avatarUrl: avatarDisplayUrl(cached.avatar)
      })
    }
    try {
      const res = await app.request({ url: '/auth/profile' })
      if (res.code === 200) {
        const userInfo = res.data || {}
        wx.setStorageSync('userInfo', userInfo)
        app.globalData.userInfo = userInfo
        this.setData({
          userInfo,
          avatarUrl: avatarDisplayUrl(userInfo.avatar)
        })
      }
    } catch (e) {}
  },

  async loadStats() {
    const favCars = (wx.getStorageSync('favCars') || []).length
    try {
      const [statRes, orderRes] = await Promise.all([
        app.request({ url: '/users/stats' }),
        app.request({ url: '/orders' })
      ])

      let totalOrders = 0
      let reviews = 0
      let orderEntries = this.data.orderEntries

      if (statRes.code === 200 && statRes.data) {
        totalOrders = statRes.data.totalOrders || 0
        reviews = statRes.data.reviews || 0
      }

      if (orderRes.code === 200 && orderRes.data) {
        const list = orderRes.data.list || []
        wx.setStorageSync(this.userScopedKey('lastOrderList'), list)
        const unreadByTab = {}
        const tabVals = ['unpaid', 'paid', 'using', 'done']
        tabVals.forEach(val => {
          const ids = list.filter(o => o.status === val).map(o => String(o.id))
          const seenIds = wx.getStorageSync(this.userScopedKey('order_tab_seen_ids_' + val)) || []
          const seenSet = new Set((seenIds || []).map(String))
          unreadByTab[val] = ids.filter(id => !seenSet.has(id)).length
        })
        orderEntries = this.data.orderEntries.map(e => ({
          ...e,
          count: unreadByTab[e.val] || 0
        }))
      }

      this.setData({
        stats: { totalOrders, favCars, reviews },
        orderEntries
      })
    } catch (e) {
      this.setData({
        stats: { totalOrders: 0, favCars, reviews: 0 }
      })
    }
  },

  chooseAvatar() {
    const token = wx.getStorageSync('token')
    if (!token) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempPath = res.tempFiles[0].tempFilePath
        wx.showLoading({ title: '上传中...' })
        wx.uploadFile({
          url: app.globalData.baseUrl + '/auth/avatar',
          filePath: tempPath,
          name: 'file',
          header: { Authorization: 'Bearer ' + token },
          success: (uploadRes) => {
            wx.hideLoading()
            if (uploadRes.statusCode !== 200) {
              wx.showToast({ title: '上传失败', icon: 'none' })
              return
            }
            try {
              const data = JSON.parse(uploadRes.data)
              if (data.code === 200 && data.data && data.data.avatar) {
                // 与数据库一致存相对路径；新文件名每次不同可避免图片缓存不更新
                const rel = data.data.avatar
                const userInfo = { ...this.data.userInfo, avatar: rel }
                wx.setStorageSync('userInfo', userInfo)
                app.globalData.userInfo = userInfo
                this.setData({
                  userInfo,
                  avatarUrl: avatarDisplayUrl(rel)
                })
                wx.showToast({ title: '头像已更新', icon: 'success' })
                this.loadUserInfo()
              } else {
                wx.showToast({ title: data.message || '上传失败', icon: 'none' })
              }
            } catch (e) {
              wx.showToast({ title: '上传失败', icon: 'none' })
            }
          },
          fail: () => {
            wx.hideLoading()
            wx.showToast({ title: '网络错误', icon: 'none' })
          }
        })
      }
    })
  },

  editProfile() {
    wx.showModal({
      title: '修改昵称',
      editable: true,
      placeholderText: '请输入新昵称',
      success: async (res) => {
        const newName = (res.content || '').trim()
        if (!res.confirm || !newName) return
        try {
          const resp = await app.request({
            url: '/auth/profile',
            method: 'PUT',
            data: { nickname: newName }
          })
          if (resp.code === 200) {
            const userInfo = resp.data || {}
            wx.setStorageSync('userInfo', userInfo)
            app.globalData.userInfo = userInfo
            this.setData({ userInfo, avatarUrl: avatarDisplayUrl(userInfo.avatar) })
            wx.showToast({ title: '修改成功', icon: 'success' })
          } else {
            wx.showToast({ title: resp.message || '修改失败', icon: 'none' })
          }
        } catch (e) {
          wx.showToast({ title: '网络错误，请稍后重试', icon: 'none' })
        }
      }
    })
  },

  goOrders(e) {
    const tab = e.currentTarget.dataset.tab || 'all'
    if (tab === 'all') {
      try {
        const list = (wx.getStorageSync(this.userScopedKey('lastOrderList')) || []).map(o => String(o.id))
        wx.setStorageSync(this.userScopedKey('order_tab_seen_ids_all'), list)
      } catch (err) {}
    } else {
      try {
        const list = wx.getStorageSync(this.userScopedKey('lastOrderList')) || []
        const ids = list.filter(o => o.status === tab).map(o => String(o.id))
        wx.setStorageSync(this.userScopedKey('order_tab_seen_ids_' + tab), ids)
      } catch (err) {}
    }
    wx.switchTab({ url: '/pages/order/order' })
    // tab切换通过全局变量传递
    app.globalData.orderTab = tab
  },

  goFavorites() {
    wx.navigateTo({ url: '/pages/favorites/favorites' })
  },

  goReviews() {
    wx.navigateTo({ url: '/pages/review/review' })
  },

  onMenuItem(e) {
    const action = e.currentTarget.dataset.action
    const routes = {
      address:   '/pages/address/address',
      favorites: '/pages/favorites/favorites',
      reviews:   '/pages/review/review',
      ai:        '/pages/ai-chat/ai-chat',
      security:  null,
      coupon:    null,
      recharge:  null,
      about:     null
    }
    if (action === 'service') {
      wx.makePhoneCall({ phoneNumber: '400-888-8888' })
      return
    }
    if (action === 'about') {
      wx.showModal({ title: '驭境出行', content: '版本：1.0.0\n精致出行，从选车开始\n联系我们：400-888-8888', showCancel: false })
      return
    }
    const url = routes[action]
    if (url) wx.navigateTo({ url })
    else wx.showToast({ title: '功能开发中', icon: 'none' })
  },

  onSwitchChange(e) {
    const action = e.currentTarget.dataset.action
    const checked = e.detail.value
    if (action === 'notify') {
      wx.showToast({ title: checked ? '已开启通知' : '已关闭通知', icon: 'none' })
    }
  },

  logout() {
    wx.showModal({
      title: '退出登录',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('token')
          wx.removeStorageSync('userInfo')
          app.globalData.token = null
          app.globalData.userInfo = null
          wx.reLaunch({ url: '/pages/login/login' })
        }
      }
    })
  }
})