 // pages/ai-chat/ai-chat.js
const app = getApp()
const { getCarImageUrl } = require('../../utils/carImages.js')

Page({
  data: {
    msgList: [],
    inputText: '',
    pickedImagePath: '',
    canSend: false,
    inputFocus: false,
    scrollId: '',
    aiTyping: false,
    uploading: false,
    statusBarHeight: 44,
    navHeight: 88,
    quickAsks: [
      '帮我推荐一款性价比高的车',
      '有什么新能源车型？',
      '豪华商务车有哪些？',
      '租车流程是什么？',
      '押金怎么退？'
    ]
  },

  onLoad(options) {
    const sys = wx.getSystemInfoSync()
    const navHeight = sys.statusBarHeight + 44
    this.setData({
      statusBarHeight: sys.statusBarHeight,
      navHeight
    })
    // 如果从车辆详情进来，自动发送询问
    if (options.carName) {
      setTimeout(() => {
        this.setData({ inputText: `请介绍一下 ${options.carName} 这款车` })
        this.sendMsg()
      }, 500)
    } else {
      // 加载历史记录
      const history = wx.getStorageSync('aiChatHistory') || []
      if (history.length > 0) this.setData({ msgList: this.decorateMsgList(history) })
    }
  },

  normalizeAiText(text) {
    const raw = String(text || '')
    return raw
      .replace(/\*\*/g, '')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/^\s*[-*]\s+/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  },

  isCarInCart(carId) {
    const cart = wx.getStorageSync('cart') || []
    return cart.some(c => String(c.id) === String(carId))
  },

  markRecCarsAdded(recCars = []) {
    return recCars.map(c => ({
      ...c,
      imageUrl: getCarImageUrl(c.id) || c.imageUrl,
      added: this.isCarInCart(c.id)
    }))
  },

  decorateMsgList(list = []) {
    return list.map(m => ({
      ...m,
      recCars: this.markRecCarsAdded(m.recCars || [])
    }))
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value })
    this.refreshCanSend()
  },

  refreshCanSend() {
    const hasText = String(this.data.inputText || '').trim().length > 0
    const hasImage = !!this.data.pickedImagePath
    const busy = !!this.data.aiTyping || !!this.data.uploading
    this.setData({ canSend: (hasText || hasImage) && !busy })
  },

  sendQuickAsk(e) {
    this.setData({ inputText: e.currentTarget.dataset.text })
    this.refreshCanSend()
    this.sendMsg()
  },

  getTime() {
    const d = new Date()
    return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
  },

  async sendMsg() {
    if (!this.data.canSend) return
    if (this.data.uploading || this.data.aiTyping) return

    const text = String(this.data.inputText || '').trim()
    const imagePath = this.data.pickedImagePath

    // 有图片：图片+文字一起上传，模型同时处理
    if (imagePath) {
      this.sendImageMsg(imagePath, text)
      return
    }

    if (!text) return

    const userMsg = {
      id: Date.now(),
      role: 'user',
      content: text,
      time: this.getTime()
    }

    const msgList = [...this.data.msgList, userMsg]
    this.setData({ msgList, inputText: '', scrollId: `msg-${userMsg.id}` })
    this.refreshCanSend()

    // 显示打字中
    const typingId = Date.now() + 1
    const typingMsg = { id: typingId, role: 'ai', content: '', typing: true, time: '' }
    this.setData({
      msgList: [...msgList, typingMsg],
      aiTyping: true,
      scrollId: `msg-${typingId}`
    })
    this.refreshCanSend()

    try {
      const res = await app.request({
        url: '/ai/chat',
        method: 'POST',
        data: {
          messages: this.data.msgList,
          message: text
        }
      })
      if (res.code === 200) {
        const { content, recCars } = res.data || {}
        const aiMsg = {
          id: typingId,
          role: 'ai',
          content: this.normalizeAiText(content || ''),
          recCars: this.markRecCarsAdded(recCars || []),
          typing: false,
          time: this.getTime()
        }
        const finalList = this.decorateMsgList(this.data.msgList.map(m => m.id === typingId ? aiMsg : m))
        this.setData({ msgList: finalList, aiTyping: false, scrollId: `msg-${typingId}` })
        wx.setStorageSync('aiChatHistory', finalList.slice(-40))
        this.refreshCanSend()
      } else {
        throw new Error(res.message || 'AI 服务异常')
      }
    } catch (e) {
      const detail =
        (e && typeof e === 'object' && (e.message || e.data && e.data.message)) ||
        (typeof e === 'string' ? e : '');
      const aiMsg = {
        id: typingId,
        role: 'ai',
        content: detail
          ? `AI 服务暂不可用：${detail}`
          : 'AI 服务暂不可用，请稍后再试。',
        recCars: [],
        typing: false,
        time: this.getTime()
      }
      const finalList = this.data.msgList.map(m => m.id === typingId ? aiMsg : m)
      this.setData({ msgList: finalList, aiTyping: false, scrollId: `msg-${typingId}` })
      this.refreshCanSend()
    }
  },

  chooseCarImage() {
    if (this.data.uploading) return
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePaths = res.tempFilePaths || []
        if (tempFilePaths.length === 0) return
        this.setData({ pickedImagePath: tempFilePaths[0] })
        this.refreshCanSend()
      }
    })
  },

  clearPickedImage() {
    this.setData({ pickedImagePath: '' })
    this.refreshCanSend()
  },

  sendImageMsg(imagePath, text = '') {
    const token = wx.getStorageSync('token')
    if (!token) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    const userText = String(text || '').trim()
    const userMsgContent = userText || '已上传车辆图片'
    this.setData({
      inputText: '',
      pickedImagePath: '',
      uploading: true
    })
    this.refreshCanSend()

    const userMsg = {
      id: Date.now(),
      role: 'user',
      content: userMsgContent,
      imageUrl: imagePath,
      time: this.getTime()
    }

    const msgList = [...this.data.msgList, userMsg]
    this.setData({ msgList, scrollId: `msg-${userMsg.id}` })

    // 显示打字中
    const typingId = Date.now() + 1
    const typingMsg = { id: typingId, role: 'ai', content: '', typing: true, time: '' }
    this.setData({
      msgList: [...msgList, typingMsg],
      aiTyping: true,
      scrollId: `msg-${typingId}`
    })
    this.refreshCanSend()

    const baseUrl = app.globalData.baseUrl || 'http://127.0.0.1:5000/api'
    wx.uploadFile({
      url: `${baseUrl}/ai/recognize`,
      filePath: imagePath,
      name: 'image',
      header: {
        Authorization: `Bearer ${token}`
      },
      formData: {
        // 把用户的文字问题一起带给后端（与图片同时处理）
        message: userText || ''
      },
      success: (res) => {
        let payload = {}
        try {
          payload = JSON.parse(res.data || '{}')
        } catch (e) {}

        if (payload.code === 200) {
          const { content, recCars } = payload.data || {}
          const aiMsg = {
            id: typingId,
            role: 'ai',
            content: this.normalizeAiText(content || ''),
            recCars: this.markRecCarsAdded(recCars || []),
            typing: false,
            time: this.getTime()
          }
          const finalList = this.decorateMsgList([...msgList, aiMsg])
          this.setData({ msgList: finalList, aiTyping: false, uploading: false, scrollId: `msg-${typingId}` })
          wx.setStorageSync('aiChatHistory', finalList.slice(-40))
          this.refreshCanSend()
        } else {
          const aiMsg = {
            id: typingId,
            role: 'ai',
            content: payload.message || 'AI 服务暂不可用，请稍后再试。',
            recCars: [],
            typing: false,
            time: this.getTime()
          }
          const finalList = [...msgList, aiMsg]
          this.setData({ msgList: finalList, aiTyping: false, uploading: false, scrollId: `msg-${typingId}` })
          this.refreshCanSend()
        }
      },
      fail: (e) => {
        const aiMsg = {
          id: typingId,
          role: 'ai',
          content: '图片上传失败或 AI 服务暂不可用，请稍后再试。',
          recCars: [],
          typing: false,
          time: this.getTime()
        }
        const finalList = [...msgList, aiMsg]
        this.setData({ msgList: finalList, aiTyping: false, uploading: false, scrollId: `msg-${typingId}` })
        this.refreshCanSend()
      }
    })
  },

  clearChat() {
    wx.showModal({
      title: '清空聊天',
      content: '确定要清空所有聊天记录吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('aiChatHistory')
          this.setData({ msgList: [] })
        }
      }
    })
  },

  openMessageActions(e) {
    const msgId = e.currentTarget.dataset.id
    const content = e.currentTarget.dataset.content || ''
    wx.showActionSheet({
      itemList: ['复制', '清空聊天记录', '删除此条聊天记录'],
      success: ({ tapIndex }) => {
        if (tapIndex === 0) {
          if (!content) {
            wx.showToast({ title: '该消息无文本可复制', icon: 'none' })
            return
          }
          wx.setClipboardData({ data: String(content) })
          return
        }
        if (tapIndex === 1) {
          this.clearChat()
          return
        }
        if (tapIndex === 2) {
          const msgList = this.data.msgList.filter(m => String(m.id) !== String(msgId))
          this.setData({ msgList })
          wx.setStorageSync('aiChatHistory', msgList.slice(-40))
        }
      }
    })
  },

  goCarDetail(e) {
    wx.navigateTo({ url: `/pages/car-detail/car-detail?id=${e.currentTarget.dataset.id}` })
  },

  addToCart(e) {
    const item = e.currentTarget.dataset.item
    const msgId = e.currentTarget.dataset.msgId
    let cart = wx.getStorageSync('cart') || []
    const idx = cart.findIndex(c => c.id === item.id)
    if (idx >= 0) {
      wx.showToast({ title: '已加入', icon: 'none' })
      return
    }
    cart.push({ ...item, quantity: 1, days: 1 })
    wx.setStorageSync('cart', cart)
    app.updateCartCount()
    const msgList = this.data.msgList.map(m => {
      if (String(m.id) !== String(msgId)) return m
      return {
        ...m,
        recCars: (m.recCars || []).map(c => (
          String(c.id) === String(item.id) ? { ...c, added: true } : c
        ))
      }
    })
    this.setData({ msgList })
    wx.setStorageSync('aiChatHistory', msgList.slice(-40))
    wx.showToast({ title: '已加入购物车', icon: 'success' })
  },

  goBack() {
    wx.navigateBack()
  }
})