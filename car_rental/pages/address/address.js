// pages/address/address.js
Page({
  data: {
    addrList: [],
    showForm: false,
    editingAddr: {},
    selectMode: false
  },

  onLoad(options) {
    this.setData({ selectMode: options.select === '1' })
    this.loadAddrs()
  },

  onShow() { this.loadAddrs() },

  loadAddrs() {
    const list = wx.getStorageSync('addrList') || []
    this.setData({ addrList: list })
  },

  saveToStorage(list) {
    wx.setStorageSync('addrList', list)
    this.setData({ addrList: list })
  },

  addAddr() {
    this.setData({ showForm: true, editingAddr: { isDefault: false } })
  },

  editAddr(e) {
    this.setData({ showForm: true, editingAddr: { ...e.currentTarget.dataset.addr } })
  },

  closeForm() {
    this.setData({ showForm: false, editingAddr: {} })
  },

  onFormInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`editingAddr.${field}`]: e.detail.value })
  },

  onRegionChange(e) {
    const [province, city, district] = e.detail.value
    this.setData({
      'editingAddr.province': province,
      'editingAddr.city': city,
      'editingAddr.district': district,
      'editingAddr.region': e.detail.value
    })
  },

  onDefaultSwitch(e) {
    this.setData({ 'editingAddr.isDefault': e.detail.value })
  },

  saveAddr() {
    const { name, phone, province, detail } = this.data.editingAddr
    if (!name || !phone || !province || !detail) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' })
      return
    }
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '手机号格式不正确', icon: 'none' })
      return
    }
    let list = wx.getStorageSync('addrList') || []
    const addr = { ...this.data.editingAddr, id: this.data.editingAddr.id || Date.now() }
    // 若设为默认，取消其他默认
    if (addr.isDefault) list = list.map(a => ({ ...a, isDefault: false }))
    const idx = list.findIndex(a => a.id === addr.id)
    if (idx >= 0) list[idx] = addr
    else list.push(addr)
    // 没有任何默认则自动设第一个为默认
    if (!list.some(a => a.isDefault)) list[0].isDefault = true
    this.saveToStorage(list)
    wx.setStorageSync('defaultAddress', list.find(a => a.isDefault))
    this.closeForm()
    wx.showToast({ title: '保存成功', icon: 'success' })
  },

  setDefault(e) {
    const id = e.currentTarget.dataset.id
    let list = wx.getStorageSync('addrList') || []
    list = list.map(a => ({ ...a, isDefault: a.id === id }))
    this.saveToStorage(list)
    wx.setStorageSync('defaultAddress', list.find(a => a.isDefault))
    wx.showToast({ title: '已设为默认地址', icon: 'success' })
  },

  deleteAddr(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '确定删除该地址吗？',
      success: (res) => {
        if (res.confirm) {
          let list = (wx.getStorageSync('addrList') || []).filter(a => a.id !== id)
          if (list.length > 0 && !list.some(a => a.isDefault)) list[0].isDefault = true
          this.saveToStorage(list)
          wx.showToast({ title: '已删除', icon: 'success' })
        }
      }
    })
  },

  selectAddr(e) {
    if (!this.data.selectMode) return
    const addr = e.currentTarget.dataset.addr
    wx.setStorageSync('defaultAddress', addr)
    wx.navigateBack()
  }
})