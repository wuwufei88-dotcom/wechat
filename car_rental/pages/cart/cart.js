// pages/cart/cart.js
const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')
const { getMerchantLogoUrl } = require('../../utils/merchantImages.js')

Page({
  data: {
    cartList: [],
    groupedCart: [],
    editing: false,
    allSelected: true,
    selectedCount: 0,
    totalCount: 0,
    totalPrice: 0,
    saveAmount: 0,
    recommend: [
      { id: 5, name: '大众帕萨特', imageUrl: getCarImageUrl(5), price: 288 },
      { id: 9, name: '本田思域', imageUrl: getCarImageUrl(9), price: 228 },
      { id: 4, name: '丰田汉兰达', imageUrl: getCarImageUrl(4), price: 398 },
      { id: 6, name: '比亚迪汉EV', imageUrl: getCarImageUrl(6), price: 368 }
    ]
  },

  onShow() {
    this.loadCart()
    app.markCartSeen()
  },

  onTabItemTap() {
    // 点击底部购物车 tab 时立即清除未读角标
    app.markCartSeen()
  },

  loadCart() {
    let cart = wx.getStorageSync('cart') || []
    // 确保每项都有 selected、quantity、days 且为数字
    cart = cart.map(item => ({
      ...item,
      imageUrl: item.imageUrl || ((item.images && item.images[0]) ? item.images[0] : getCarImageUrl(item.id)),
      selected: item.selected !== false,
      quantity: Math.max(1, parseInt(item.quantity, 10) || 1),
      days: Math.max(1, parseInt(item.days, 10) || 1)
    }))
    this.setData({ cartList: cart })
    this.groupCart(cart)
    this.calcTotal(cart)
    app.updateCartCount()
  },

  groupCart(cart) {
    const merchantMap = {
      '豪驰租车': 1,
      '新能源之家': 2,
      '惠民租车': 3,
      '畅行租车': 4,
      '快捷租车': 5
    }
    const groups = {}
    cart.forEach(item => {
      const mid = item.merchantId || item.merchant_id || merchantMap[item.merchantName] || 0
      if (!groups[mid]) {
        groups[mid] = {
          merchantId: mid,
          merchantName: item.merchantName || '未知商家',
          merchantLogo: getMerchantLogoUrl(mid),
          items: [],
          allSelected: true
        }
      }
      groups[mid].items.push(item)
    })
    // 更新每个分组的全选状态
    Object.values(groups).forEach(g => {
      g.allSelected = g.items.every(i => i.selected)
    })
    this.setData({ groupedCart: Object.values(groups) })
  },

  calcTotal(cart) {
    const selected = cart.filter(i => i.selected)
    const q = i => Math.max(1, parseInt(i.quantity, 10) || 1)
    const d = i => Math.max(1, parseInt(i.days, 10) || 1)
    const totalPrice = selected.reduce((s, i) => s + (i.price || 0) * d(i) * q(i), 0)
    const saveAmount = selected.reduce((s, i) => {
      return s + (i.originPrice ? (i.originPrice - i.price) * d(i) * q(i) : 0)
    }, 0)
    const totalCount = cart.reduce((sum, i) => sum + q(i), 0)
    const selectedCount = selected.reduce((sum, i) => sum + q(i), 0)
    this.setData({
      selectedCount,
      totalCount,
      totalPrice: totalPrice.toFixed(2),
      saveAmount: saveAmount.toFixed(2),
      allSelected: cart.length > 0 && cart.every(i => i.selected)
    })
  },

  saveCart(cart) {
    wx.setStorageSync('cart', cart)
    this.groupCart(cart)
    this.calcTotal(cart)
    app.updateCartCount()
    // 正在购物车内操作，视为已查看，不再累积未读角标
    app.markCartSeen()
  },

  // 切换单项选中
  toggleItemSelect(e) {
    const id = e.currentTarget.dataset.id
    const cart = this.data.cartList.map(item =>
      item.id === id ? { ...item, selected: !item.selected } : item
    )
    this.setData({ cartList: cart })
    this.saveCart(cart)
  },

  // 切换商家全选
  toggleMerchantSelect(e) {
    const mid = e.currentTarget.dataset.mid
    const group = this.data.groupedCart.find(g => g.merchantId === mid)
    const allSel = group.allSelected
    const cart = this.data.cartList.map(item =>
      item.merchantId === mid ? { ...item, selected: !allSel } : item
    )
    this.setData({ cartList: cart })
    this.saveCart(cart)
  },

  // 全选/取消全选
  toggleSelectAll() {
    const allSelected = !this.data.allSelected
    const cart = this.data.cartList.map(item => ({ ...item, selected: allSelected }))
    this.setData({ cartList: cart })
    this.saveCart(cart)
  },

  // 修改数量
  changeQuantity(e) {
    const { id, delta } = e.currentTarget.dataset
    const deltaNum = parseInt(delta, 10) || 0
    const cart = this.data.cartList.map(item => {
      if (item.id === id) {
        const currentQty = Math.max(1, parseInt(item.quantity, 10) || 1)
        const quantity = Math.max(1, currentQty + deltaNum)
        return { ...item, quantity }
      }
      return item
    })
    this.setData({ cartList: cart })
    this.saveCart(cart)
  },

  changeDays(e) {
    const { id, delta } = e.currentTarget.dataset
    const deltaNum = parseInt(delta, 10) || 0
    const cart = this.data.cartList.map(item => {
      if (item.id === id) {
        const currentDays = parseInt(item.days, 10) || 1
        const days = Math.max(1, currentDays + deltaNum)
        return { ...item, days }
      }
      return item
    })
    this.setData({ cartList: cart })
    this.saveCart(cart)
  },

  // 删除单项
  removeItem(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '确定要从购物车移除该车型吗？',
      success: (res) => {
        if (res.confirm) {
          const cart = this.data.cartList.filter(item => item.id !== id)
          this.setData({ cartList: cart })
          this.saveCart(cart)
        }
      }
    })
  },

  // 删除选中项
  deleteSelected() {
    if (this.data.selectedCount === 0) {
      wx.showToast({ title: '请先选择要删除的车型', icon: 'none' })
      return
    }
    wx.showModal({
      title: '确认删除',
      content: `确定删除已选 ${this.data.selectedCount} 件车型吗？`,
      success: (res) => {
        if (res.confirm) {
          const cart = this.data.cartList.filter(item => !item.selected)
          this.setData({ cartList: cart, editing: cart.length > 0 && this.data.editing })
          this.saveCart(cart)
        }
      }
    })
  },

  toggleEdit() {
    this.setData({ editing: !this.data.editing })
  },

  // 结算
  checkout() {
    if (this.data.selectedCount === 0) {
      wx.showToast({ title: '请先选择要租赁的车型', icon: 'none' })
      return
    }
    const selected = this.data.cartList.filter(i => i.selected)
    wx.setStorageSync('checkoutItems', selected)
    wx.navigateTo({ url: '/pages/order/order-confirm?from=cart' })
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/car-detail/car-detail?id=${e.currentTarget.dataset.id}` })
  },

  goCarList() {
    wx.switchTab({ url: '/pages/car-list/car-list' })
  }
})