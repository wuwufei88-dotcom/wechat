// pages/car-list/car-list.js
const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')

// 车图路径见 utils/carImages.js，图片放 images/cars/，ID 对照见该目录 README

Page({
  data: {
    keyword: '',
    searchInputFocus: false,
    showFilter: false,
    hasFilter: false,
    listMode: false,
    activeCate: 0,
	realName:'',
    sortBy: 'default',
    sortAsc: false,
    priceRange: '',
    seats: '',
    categories: [
      { id: 0, name: '全部' },
      { id: 1, name: '经济型' },
      { id: 2, name: '豪华型' },
      { id: 3, name: 'SUV' },
      { id: 4, name: '商务型' },
      { id: 5, name: '新能源' }
    ],
    sortOptions: [
      { val: 'default', label: '综合' },
      { val: 'price', label: '价格' },
      { val: 'orders', label: '销量' },
      { val: 'rating', label: '评分' }
    ],
    priceRanges: [
      { val: '', label: '不限' },
      { val: '0-200', label: '200以内' },
      { val: '200-400', label: '200-400' },
      { val: '400-600', label: '400-600' },
      { val: '600+', label: '600以上' }
    ],
    seatOptions: [
      { val: '', label: '不限' },
      { val: '5', label: '5座' },
      { val: '6', label: '6座' },
      { val: '7', label: '7座及以上' }
    ],
    carList: [],
    page: 1,
    loading: false,
    noMore: false
  },

  onLoad(options) {
    if (options.category) {
      const cateMap = { luxury: 2, economy: 1, suv: 3 }
      this.setData({ activeCate: cateMap[options.category] || 0 })
    }
    if (options.merchantId) {
      const mid = parseInt(options.merchantId, 10)
      if (!isNaN(mid)) this._merchantId = mid
    }
    if (options.merchantName) {
      wx.setNavigationBarTitle({ title: decodeURIComponent(options.merchantName) + ' - 在售车型' })
    }
    this.loadCars(true)
  },

  onShow() {
    const app = getApp()
    if (app.globalData.focusCarListSearch) {
      app.globalData.focusCarListSearch = false
      this.setData({ searchInputFocus: true })
      const that = this
      setTimeout(() => {
        that.setData({ searchInputFocus: false })
      }, 300)
    }
  },

  onSearchFocus() {
    // 不在此处把 searchInputFocus 设为 false，避免程序化 focus 后立刻失焦导致光标消失、无法输入
    // 仅由 onShow 里的 setTimeout 在 300ms 后重置
  },

  onPullDownRefresh() {
    this.setData({ page: 1, noMore: false })
    this.loadCars(true).then(() => wx.stopPullDownRefresh())
  },

  onReachBottom() {
    if (!this.data.noMore && !this.data.loading) {
      this.loadMore()
    }
  },

  async loadCars(reset = false) {
    if (this.data.loading) return
    const page = reset ? 1 : this.data.page
    this.setData({ loading: true })
    try {
      const params = {
        tag: this.data.realName,
        keyword: this.data.keyword || '',
        sortBy: this.data.sortBy,
        page,
        pageSize: 10
      }
      if (this._merchantId) params.merchantId = this._merchantId

      // 价格区间
      const pr = this.data.priceRange
      if (pr === '0-200') {
        params.priceMax = 200
      } else if (pr === '200-400') {
        params.priceMin = 200
        params.priceMax = 400
      } else if (pr === '400-600') {
        params.priceMin = 400
        params.priceMax = 600
      } else if (pr === '600+') {
        params.priceMin = 600
      }

      // 座位
      if (this.data.seats) {
        params.seats = parseInt(this.data.seats, 10)
      }

      const res = await app.request({
        url: '/cars',
        data: params
      })
      if (res.code === 200) {
        const raw = (res.data && res.data.list) || []
        const list = raw.map(item => ({
          ...item,
          imageUrl: getCarImageUrl(item.id),
          tags: Array.isArray(item.tags) ? item.tags : (item.tags ? [item.tags] : []),
          seats: item.seats || 5,
          fuel: item.fuel || '汽油',
          rating: item.rating || 5,
          orders: item.orders || 0,
          originPrice: item.originPrice || item.origin_price || null,
          merchantName: item.merchantName || ''
        }))
        const carList = page === 1 ? list : [...this.data.carList, ...list]
        const noMore = carList.length >= (res.data.total || carList.length)
        this.setData({ carList, page, noMore })
      } else {
        wx.showToast({ title: res.message || '车辆加载失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '网络错误，请稍后重试', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  loadMore() {
    if (this.data.noMore || this.data.loading) return
    const nextPage = this.data.page + 1
    this.setData({ page: nextPage })
    this.loadCars()
  },

  onSearch(e) {
    this.setData({ keyword: e.detail.value })
  },

  doSearch() {
    this.setData({ page: 1, noMore: false })
    this.loadCars(true)
  },

  clearSearch() {
    this.setData({ keyword: '' })
    this.setData({ page: 1, noMore: false })
    this.loadCars(true)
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
    this.setData({ activeCate: e.currentTarget.dataset.id, realName })
    this.setData({ page: 1, noMore: false })
    this.loadCars(true)
  },

  onSort(e) {
    const val = e.currentTarget.dataset.val
    if (this.data.sortBy === val) {
      this.setData({ sortAsc: !this.data.sortAsc })
    } else {
      this.setData({ sortBy: val, sortAsc: false })
    }
    this.setData({ page: 1, noMore: false })
    this.loadCars(true)
  },

  toggleLayout() {
    this.setData({ listMode: !this.data.listMode })
  },

  toggleFilter() {
    this.setData({ showFilter: !this.data.showFilter })
  },

  onPriceRange(e) {
    this.setData({ priceRange: e.currentTarget.dataset.val })
  },

  onSeats(e) {
    this.setData({ seats: e.currentTarget.dataset.val })
  },

  resetFilter() {
    this.setData({ priceRange: '', seats: '', hasFilter: false })
    this.setData({ page: 1, noMore: false })
    this.loadCars(true)
  },

  confirmFilter() {
    const hasFilter = !!(this.data.priceRange || this.data.seats)
    this.setData({ showFilter: false, hasFilter })
    this.setData({ page: 1, noMore: false })
    this.loadCars(true)
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/car-detail/car-detail?id=${e.currentTarget.dataset.id}` })
  },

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