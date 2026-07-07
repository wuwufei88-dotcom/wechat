// pages/order/order-confirm.js
const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')

Page({
  data: {
    items: [],
    address: null,
	Raddress:null,
    startDate: '',
    endDate: '',
    totalDays: 1,
    orderMethod: 'online',
    remark: '',
    selectedCoupon: null,
    submitting: false,
    orderMethods: [
      { val: 'online', icon: '💳', name: '在线支付', desc: '支持微信支付、支付宝' },
      { val: 'arrival', icon: '🏪', name: '到店支付', desc: '取车时线下付款' }
    ],
    feeList: [],
    finalPrice: 0
  },

  onLoad(options) {
    const from = options.from
    let items = from === 'cart'
      ? wx.getStorageSync('checkoutItems') || []
      : wx.getStorageSync('buyNow') || []
    items = items.map(i => ({
      ...i,
      imageUrl: getCarImageUrl(i.id) || i.imageUrl,
      quantity: Math.max(1, parseInt(i.quantity, 10) || 1),
      days: Math.max(1, parseInt(i.days, 10) || 1)
    }))
	// 取出所有 items 中最大的 days，赋值给 totalDays
	const totalDays = Math.max(...items.map(i => i.days), 1)
    const addr = wx.getStorageSync('defaultAddress') || {}
    const Raddress = (addr.province||'')+(addr.city||'')+(addr.district||'')+(addr.detail||'')
    this.setData({ items, address : addr, Raddress, totalDays })
    this.calcFee()
    this.setDefaultDates()
  },
  
  onShow(){
	  const addr = wx.getStorageSync('defaultAddress') || null
	  const Raddress = (addr.province||'')+(addr.city||'')+(addr.district||'')+(addr.detail||'')
	  this.setData({ address : addr, Raddress })
  },

  setDefaultDates() {
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + this.data.totalDays)
    const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
    this.setData({ startDate: fmt(today), endDate: fmt(tomorrow)})
    this.calcFee()
  },

  calcFee() {
    const { items, totalDays, selectedCoupon } = this.data
    const q = i => Math.max(1, parseInt(i.quantity, 10) || 1)
    const d = i => parseInt(i.days, 10) || totalDays || 1
    const carFee = items.reduce((s, i) => s + (i.price || 0) * d(i) * q(i), 0)
    const deposit = 2000
    const couponAmt = selectedCoupon ? selectedCoupon.amount : 0
    const finalPrice = Math.max(0, carFee - couponAmt)
    const feeList = [
      { label: '车辆租金', val: `¥${carFee.toFixed(2)}` },
      { label: `租期 ${totalDays} 天`, val: '' },
      { label: '押金（还车后退）', val: `¥${deposit}` },
      { label: '优惠券', val: couponAmt > 0 ? `-¥${couponAmt}` : '未使用', red: couponAmt > 0 },
      { label: '服务费', val: '¥0（免服务费）' },
    ]
    this.setData({ feeList, finalPrice: (finalPrice + deposit).toFixed(2) })
  },

  changeDays(e) {
    const { id, delta } = e.currentTarget.dataset
    const deltaNum = parseInt(delta, 10) || 0
    const items = this.data.items.map(item => {
      if (item.id !== id) return item
      const currentDays = parseInt(item.days, 10) || 1
      return { ...item, days: Math.max(1, currentDays + deltaNum) }
    })
    this.setData({ items })
    this.calcFee()
  },

  pickStartDate() {
    wx.showModal({
      title: '取车日期',
      editable: true,
      placeholderText: '输入日期 如：2026-03-01',
      success: (res) => {
        if (res.confirm && res.content) {
          this.setData({ startDate: res.content })
          this.calcDateDiff()
        }
      }
    })
  },

  pickEndDate() {
    wx.showModal({
      title: '还车日期',
      editable: true,
      placeholderText: '输入日期 如：2026-03-05',
      success: (res) => {
        if (res.confirm && res.content) {
          this.setData({ endDate: res.content })
          this.calcDateDiff()
        }
      }
    })
  },

  calcDateDiff() {
    const { startDate, endDate } = this.data
    if (startDate && endDate) {
      const diff = Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000))
      this.setData({ totalDays: diff })
      this.calcFee()
    }
  },

  selectMethod(e) {
    this.setData({ orderMethod: e.currentTarget.dataset.val })
  },

  onRemark(e) {
    this.setData({ remark: e.detail.value })
  },

  selectAddress() {
    wx.navigateTo({ url: '/pages/address/address?select=1' })
  },

  selectCoupon() {
    wx.showToast({ title: '暂无可用优惠券', icon: 'none' })
  },

  async submitOrder() {
    if (!this.data.address) {
      wx.showToast({ title: '请选择取车地址', icon: 'none' })
      return
    }
    if (!this.data.startDate || !this.data.endDate) {
      wx.showToast({ title: '请选择租赁时间', icon: 'none' })
      return
    }
    this.setData({ submitting: true })
    try {
      const payload = {
        items: this.data.items.map(i => ({
          id: i.id,
          price: i.price,
          days: i.days || this.data.totalDays,
          merchantId: i.merchantId,
          name: i.name,
          imageUrl: i.imageUrl,
          merchantName: i.merchantName,
		  quantity:i.quantity
        })),
        address: this.data.Raddress,
        startDate: this.data.startDate,
        endDate: this.data.endDate,
        totalDays: this.data.totalDays,
        orderMethod: this.data.orderMethod,
        remark: this.data.remark
      }

      const res = await app.request({
        url: '/orders',
        method: 'POST',
        data: payload
      })

      if (res.code !== 200) {
        wx.showToast({ title: res.message || '提交失败，请重试', icon: 'none' })
        return
      }

      const { orderId, totalPrice, status } = res.data || {}
      const amount = totalPrice != null ? totalPrice : this.data.finalPrice

      // 在线支付：必须弹出模拟支付弹窗，用户确认后调后端更新订单状态
      if (this.data.orderMethod === 'online' && status === 'unpaid') {
        wx.showModal({
          title: '模拟支付',
          content: `订单已生成。模拟支付金额：¥${amount}\n\n点击「确认支付」将更新订单状态为已支付（仅演示，不产生真实扣款）。`,
          confirmText: '确认支付',
          cancelText: '取消',
          success: (r) => {
            if (r.confirm) {
              wx.showLoading({ title: '支付中...' })
              app.request({
                url: `/orders/${orderId}/pay`,
                method: 'POST'
              }).then((payRes) => {
                wx.hideLoading()
                if (payRes.code === 200) {
                  // 从购物车移除已结算的商品
                  const orderedIds = (this.data.items || []).map(i => i.id)
                  let cart = wx.getStorageSync('cart') || []
                  cart = cart.filter(item => !orderedIds.includes(item.id))
                  wx.setStorageSync('cart', cart)
                  app.updateCartCount()
                  wx.showToast({ title: '支付成功', icon: 'success' })
                  app.globalData.orderTab = 'all'
                  setTimeout(() => wx.switchTab({ url: '/pages/order/order' }), 800)
                } else {
                  wx.showToast({ title: payRes.message || '支付失败', icon: 'none' })
                }
              }).catch((err) => {
                wx.hideLoading()
                wx.showToast({ title: '支付异常，请稍后再试', icon: 'none' })
              })
            } else {
              wx.showToast({ title: '订单已创建，可稍后在订单页支付', icon: 'none' })
              setTimeout(() => wx.redirectTo({ url: '/pages/order/order' }), 1200)
            }
          }
        })
        return
      }

      // 到店支付：订单已是 paid，直接提示并跳转
      wx.showToast({ title: '下单成功', icon: 'success' })
      const orderedIds = (this.data.items || []).map(i => i.id)
      let cart = wx.getStorageSync('cart') || []
      cart = cart.filter(item => !orderedIds.includes(item.id))
      wx.setStorageSync('cart', cart)
      app.updateCartCount()
      app.globalData.orderTab = 'all'
      setTimeout(() => wx.switchTab({ url: '/pages/order/order' }), 1000)
    } catch (e) {
      wx.showToast({ title: '提交失败，请重试', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  }
})