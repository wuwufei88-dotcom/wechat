// pages/order/order.js
const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')

const STATUS_MAP = {
  unpaid:    { text: '待支付',   cls: 'status-unpaid' },
  paid:      { text: '待取车',   cls: 'status-paid' },
  using:     { text: '使用中',   cls: 'status-using' },
  done:      { text: '已完成',   cls: 'status-done' },
  refunded:  { text: '已退款',   cls: 'status-refunded' },
  cancelled: { text: '已取消',   cls: 'status-cancelled' }
}

Page({
  data: {
    activeTab: 'all',
    currentTabLabel: '全部',
    tabs: [
      { val: 'all',    label: '全部',  count: 0, showDot: false },
      { val: 'unpaid', label: '待支付', count: 0, showDot: false },
      { val: 'paid',   label: '待取车', count: 0, showDot: false },
      { val: 'using',  label: '使用中', count: 0, showDot: false },
      { val: 'done',   label: '已完成', count: 0, showDot: false }
    ],
    orderList: []
  },

  onShow() {
    // 从“我的”页面跳转时可能会带上预选 tab
    const presetTab = app.globalData.orderTab
    if (presetTab) {
      const tab = this.data.tabs.find(t => t.val === presetTab)
      if (tab) {
        this.setData({ activeTab: presetTab, currentTabLabel: tab.label })
      }
      app.globalData.orderTab = null
    }
    this.loadOrders()
  },

  userScopedKey(base) {
    const user = wx.getStorageSync('userInfo') || {}
    const uid = user.id || user.userId || user.phone || 'guest'
    return `${base}_${uid}`
  },

  onTabItemTap() {
    // 底部 tab 点击订单页时，按当前 tab 立即标记已读并联动“全部”
    const orders = this._allOrders || []
    this.markSeenByTab(this.data.activeTab, orders)
    if (orders.length > 0) {
      const tabs = this.computeUnreadTabs(orders)
      this.setData({ tabs })
    }
  },

  getSeenIds(tabVal) {
    return wx.getStorageSync(this.userScopedKey('order_tab_seen_ids_' + tabVal)) || []
  },

  setSeenIds(tabVal, ids) {
    wx.setStorageSync(this.userScopedKey('order_tab_seen_ids_' + tabVal), ids.map(String))
  },

  getAllSeenSet() {
    // “全部”已读 = 各状态页已读的并集（这样看过某个状态后，“全部”会立刻减少）
    const vals = this.data.tabs.map(t => t.val).filter(v => v !== 'all')
    const set = new Set()
    vals.forEach(v => {
      const ids = this.getSeenIds(v)
      ids.forEach(id => set.add(String(id)))
    })
    // 若用户进入过“全部”，也纳入已读集合
    this.getSeenIds('all').forEach(id => set.add(String(id)))
    return set
  },

  computeUnreadTabs(orders) {
    const tabs = this.data.tabs.map(t => {
      const ids = (t.val === 'all' ? orders : orders.filter(o => o.status === t.val))
        .map(o => String(o.id))
      let unread = 0
      if (t.val === 'all') {
        const allSeen = this.getAllSeenSet()
        unread = ids.filter(id => !allSeen.has(id)).length
      } else {
        const seenSet = new Set(this.getSeenIds(t.val).map(String))
        unread = ids.filter(id => !seenSet.has(id)).length
      }
      return { ...t, count: unread, showDot: unread > 0 }
    })
    return tabs
  },

  markSeenByTab(tabVal, orders) {
    if (tabVal === 'all') {
      // 查看全部：当前订单全部标记为已读，并同步到所有状态页
      const allIds = orders.map(o => String(o.id))
      this.setSeenIds('all', allIds)
      this.data.tabs
        .map(t => t.val)
        .filter(v => v !== 'all')
        .forEach(v => {
          const ids = orders.filter(o => o.status === v).map(o => String(o.id))
          this.setSeenIds(v, ids)
        })
      return
    }
    const ids = orders.filter(o => o.status === tabVal).map(o => String(o.id))
    this.setSeenIds(tabVal, ids)
  },

  async loadOrders() {
    try {
      const res = await app.request({ url: '/orders' })
      if (res.code !== 200) {
        wx.showToast({ title: res.message || '订单加载失败', icon: 'none' })
        return
      }
      const list = (res.data && res.data.list) || []
      const orders = list.map(o => ({
        ...o,
        statusText: o.statusText || STATUS_MAP[o.status]?.text || o.status,
        statusClass: o.statusClass || STATUS_MAP[o.status]?.cls || '',
        items: (o.items || []).map(c => ({ ...c, imageUrl: getCarImageUrl(c.id) || c.imageUrl }))
      }))
      wx.setStorageSync(this.userScopedKey('lastOrderList'), orders)
      this._allOrders = orders

      const { activeTab } = this.data
      // 当前选中 tab 视为已查看，并立即联动“全部”
      this.markSeenByTab(activeTab, orders)
      const tabs = this.computeUnreadTabs(orders)

      const filtered = activeTab === 'all'
        ? orders
        : orders.filter(o => o.status === activeTab)
      this.setData({ orderList: filtered, tabs })
    } catch (e) {
      wx.showToast({ title: '网络错误，请稍后重试', icon: 'none' })
    }
  },

  switchTab(e) {
    const val = e.currentTarget.dataset.val
    const tab = this.data.tabs.find(t => t.val === val)
    if (!tab) return
    this.setData({ activeTab: val, currentTabLabel: tab.label })
    // 本地筛选，避免重复请求
    const orders = this._allOrders || []
    const filtered = val === 'all' ? orders : orders.filter(o => o.status === val)
    this.setData({ orderList: filtered })
    // 查看该 tab 后立即标记已读并联动“全部”
    this.markSeenByTab(val, orders)
    const tabs = this.computeUnreadTabs(orders)
    this.setData({ tabs })
  },

  async _updateOrderStatus(id, status) {
    try {
      const res = await app.request({
        url: `/orders/${id}/status`,
        method: 'PUT',
        data: { status }
      })
      if (res.code === 200) {
        wx.showToast({ title: '状态已更新', icon: 'success' })
        this.loadOrders()
      } else {
        wx.showToast({ title: res.message || '更新失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '网络错误，请稍后重试', icon: 'none' })
    }
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    const orders = this._allOrders || []
    const order = orders.find(o => o.id === id)
    if (!order) return
    const content = [
      `订单号：${order.id}`,
      `状态：${order.statusText || ''}`,
      `金额：¥${order.totalPrice || ''}`,
      order.startDate && order.endDate ? `时间：${order.startDate} 至 ${order.endDate}` : '',
      order.remark ? `备注：${order.remark}` : ''
    ].filter(Boolean).join('\n')
    wx.showModal({
      title: '订单详情',
      content,
      showCancel: false
    })
  },

  payOrder(e) {
    const id = e.currentTarget.dataset.id
    const orders = this._allOrders || []
    const order = orders.find(o => o.id === id)
    wx.showModal({
      title: '确认支付',
      content: `需支付 ¥${order?.totalPrice || ''}`,
      confirmText: '确认支付',
      success: async (res) => {
        if (!res.confirm) return
        try {
          const payRes = await app.request({
            url: `/orders/${id}/pay`,
            method: 'POST'
          })
          if (payRes.code === 200) {
            wx.showToast({ title: '支付成功', icon: 'success' })
            this.loadOrders()
          } else {
            wx.showToast({ title: payRes.message || '支付失败', icon: 'none' })
          }
        } catch (e) {
          wx.showToast({ title: '网络错误，请稍后重试', icon: 'none' })
        }
      }
    })
  },

  cancelOrder(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '取消订单',
      content: '确定要取消该订单吗？',
      success: (res) => {
        if (res.confirm) {
          this._updateOrderStatus(id, 'cancelled')
          wx.showToast({ title: '订单已取消', icon: 'success' })
        }
      }
    })
  },

  confirmPickup(e) {
    wx.showModal({
      title: '确认取车',
      content: '请确认您已成功取到车辆',
      success: (res) => {
        if (res.confirm) {
          this._updateOrderStatus(e.currentTarget.dataset.id, 'using')
          wx.showToast({ title: '取车成功，祝您行程愉快', icon: 'success' })
        }
      }
    })
  },

  returnCar(e) {
    wx.showModal({
      title: '申请还车',
      content: '确认您已将车辆归还至指定地点？',
      success: (res) => {
        if (res.confirm) {
          this._updateOrderStatus(e.currentTarget.dataset.id, 'done')
          wx.showToast({ title: '还车完成，感谢您的使用', icon: 'success' })
        }
      }
    })
  },

  applyRefund(e) {
    wx.showModal({
      title: '申请退款',
      content: '退款将在3-5个工作日内原路退回',
      success: (res) => {
        if (res.confirm) {
          this._updateOrderStatus(e.currentTarget.dataset.id, 'refunded')
          wx.showToast({ title: '退款申请已提交', icon: 'success' })
        }
      }
    })
  },

  goReview(e) {
    wx.navigateTo({ url: `/pages/review/review?orderId=${e.currentTarget.dataset.id}` })
  },

  contactMerchant() {
    wx.makePhoneCall({ phoneNumber: '400-888-8888' })
  },

  reOrder(e) {
    const id = e.currentTarget.dataset.id
    const orders = this._allOrders || []
    const order = orders.find(o => o.id === id)
    if (!order || !order.items || !order.items.length) return
    wx.setStorageSync('buyNow', order.items)
    wx.navigateTo({ url: '/pages/order/order-confirm?from=now' })
  },

  goCarList() {
    wx.switchTab({ url: '/pages/car-list/car-list' })
  }
})