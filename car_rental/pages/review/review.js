const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')

Page({
  data: {
    orderId: null,
    orderInfo: {},
    rating: 0,
    starLabels: ['很差', '较差', '一般', '不错', '非常好'],
    selectedTags: [],
    tagSelectedSet: {}, // 快捷标签是否选中，用于 wxml 显示 active，key 为标签文案
    content: '',
    reviewImgs: [],
    quickTags: ['车况好', '服务热情', '性价比高', '准时交车', '车辆整洁', '手续简单', '值得推荐', '会再来'],
    myReviews: []
  },

  onLoad(options) {
    if (options.orderId) {
      this.loadOrderInfo(options.orderId)
    } else {
      this.loadMyReviews()
    }
  },

  async loadOrderInfo(orderId) {
    this.setData({ orderId })
    try {
      const res = await app.request({ url: `/orders/${orderId}` })
      if (res.code === 200 && res.data) {
        const order = res.data
        const first = (order.items && order.items[0]) || {}
        this.setData({
          orderInfo: {
            carId: first.id,
            carName: first.name || '车辆',
            imageUrl: getCarImageUrl(first.id) || first.imageUrl
          }
        })
        return
      }
    } catch (e) {
      // 忽略错误，使用默认占位
    }
    this.setData({
      orderInfo: {
        carName: '车辆',
        imageUrl: getCarImageUrl(1)
      }
    })
  },

  loadMyReviews() {
    const reviews = wx.getStorageSync('myReviews') || []
    const withArr = reviews.map(r => ({ ...r, starArr: Array(r.rating).fill(1) }))
    this.setData({ myReviews: withArr })
  },

  setRating(e) { this.setData({ rating: e.currentTarget.dataset.val }) },

  toggleTag(e) {
    const tag = e.currentTarget.dataset.tag
    if (!tag) return
    let tags = [...this.data.selectedTags]
    const idx = tags.indexOf(tag)
    const isSelect = idx < 0
    if (idx >= 0) tags.splice(idx, 1)
    else tags.push(tag)
    const set = { ...this.data.tagSelectedSet, [tag]: isSelect }
    this.setData({ selectedTags: tags, tagSelectedSet: set })
    wx.showToast({
      title: isSelect ? '已选：' + tag : '已取消：' + tag,
      icon: 'none',
      duration: 800
    })
  },

  onContent(e) { this.setData({ content: e.detail.value }) },

  addImg() {
    wx.chooseMedia({
      count: 4 - this.data.reviewImgs.length,
      mediaType: ['image'],
      success: (res) => {
        const imgs = [...this.data.reviewImgs, ...res.tempFiles.map(f => f.tempFilePath)]
        this.setData({ reviewImgs: imgs.slice(0, 4) })
      }
    })
  },

  removeImg(e) {
    const imgs = [...this.data.reviewImgs]
    imgs.splice(e.currentTarget.dataset.idx, 1)
    this.setData({ reviewImgs: imgs })
  },

  async submitReview() {
    if (this.data.rating === 0) {
      wx.showToast({ title: '请先打分', icon: 'none' })
      return
    }
    const review = {
      id: Date.now(),
      orderId: this.data.orderId,
      carName: this.data.orderInfo.carName,
      rating: this.data.rating,
      starArr: Array(this.data.rating).fill(1),
      content: this.data.content || '租车体验很好！',
      tags: this.data.selectedTags,
      images: this.data.reviewImgs,
      date: new Date().toLocaleDateString('zh-CN')
    }
    const reviews = wx.getStorageSync('myReviews') || []
    reviews.unshift(review)
    wx.setStorageSync('myReviews', reviews)
    try {
      await app.request({
        url: '/users/reviews',
        method: 'POST',
        data: {
          orderId: this.data.orderId,
          carId: this.data.orderInfo.carId,
          rating: this.data.rating,
          content: review.content,
          tags: this.data.selectedTags,
          images: this.data.reviewImgs
        }
      })
      wx.showToast({ title: '评价成功，感谢您的反馈', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 1500)
    } catch (e) {
      wx.showToast({ title: '提交失败，请稍后重试', icon: 'none' })
    }
  }
})