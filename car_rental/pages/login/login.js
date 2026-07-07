// pages/login/login.js
const app = getApp()

Page({
  data: {
    mode: 'login', // 'login' | 'register' | 'reset'
    loading: false,
    agreed: false,
    smsCounting: false,
    countdown: 60,
    loginForm: {
      phone: '',
      password: ''
    },
    regForm: {
      nickname: '',
      phone: '',
      code: '',
      password: '',
      occupationIndex: -1,
      occupation: ''
    },
    resetForm: {
      phone: '',
      password: '',
      passwordConfirm: ''
    },
    occupations: ['学生', '教师', '工程师', '医生', '律师', '商人', '自由职业', '其他']
  },

  switchMode(e) {
    this.setData({ mode: e.currentTarget.dataset.mode })
  },

  backToLogin() {
    this.setData({ mode: 'login' })
  },

  toggleAgree() {
    this.setData({ agreed: !this.data.agreed })
  },

  // 通用输入处理
  onInput(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value
    this.setData({ [field]: value })
  },

  onPickerChange(e) {
    const index = e.detail.value
    this.setData({
      'regForm.occupationIndex': index,
      'regForm.occupation': this.data.occupations[index]
    })
  },

  // 发送验证码
  sendSms() {
    if (this.data.smsCounting) return
    const phone = this.data.regForm.phone
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    wx.showToast({ title: '验证码已发送', icon: 'success' })
    this.setData({ smsCounting: true, countdown: 60 })
    const timer = setInterval(() => {
      const count = this.data.countdown - 1
      if (count <= 0) {
        clearInterval(timer)
        this.setData({ smsCounting: false, countdown: 60 })
      } else {
        this.setData({ countdown: count })
      }
    }, 1000)
  },

  // 登录
  async handleLogin() {
    if (!this.data.agreed) {
      wx.showToast({ title: '请先同意服务协议', icon: 'none' })
      return
    }
    const { phone, password } = this.data.loginForm
    if (!phone || !password) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' })
      return
    }
    this.setData({ loading: true })
    try {
       const res = await app.request({
         url: '/auth/login',
         method: 'POST',
         data: { phone, password }
       })

      if (res.code === 200) {
        wx.setStorageSync('token', res.data.token)
        wx.setStorageSync('userInfo', res.data.userInfo)
        app.globalData.token = res.data.token
        app.globalData.userInfo = res.data.userInfo
        wx.switchTab({ url: '/pages/index/index' })
      } else {
        wx.showToast({ title: res.message || '登录失败', icon: 'none' })
      }
    } catch (err) {
      wx.showToast({ title: '用户名或密码错误，请重试', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  // 注册
  async handleRegister() {
    if (!this.data.agreed) {
      wx.showToast({ title: '请先同意服务协议', icon: 'none' })
      return
    }
    const { nickname, phone, code, password, occupation } = this.data.regForm
    if (!nickname || !phone || !code || !password) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' })
      return
    }
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '手机号格式不正确', icon: 'none' })
      return
    }
    if (password.length < 6) {
      wx.showToast({ title: '密码至少6位', icon: 'none' })
      return
    }
    this.setData({ loading: true })
    try {
       const res = await app.request({
         url: '/auth/register',
         method: 'POST',
         data: { nickname, phone, code, password, occupation }
       })

      wx.showToast({ title: '注册成功，请登录', icon: 'success' })
      setTimeout(() => this.setData({ mode: 'login' }), 1500)
    } catch (err) {
      wx.showToast({ title: '注册失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  // 微信快速登录
  wxLogin(e) {
    if (e.detail.errMsg !== 'getPhoneNumber:ok') return
    // 调用后端微信登录接口
    wx.showToast({ title: '暂不支持', icon: 'none' })
  },

  openAgreement() {
    wx.showModal({ title: '用户协议', content: '本平台提供汽车租赁服务，用户需遵守相关法律法规...', showCancel: false })
  },

  openPrivacy() {
    wx.showModal({ title: '隐私政策', content: '我们承诺保护您的个人隐私...', showCancel: false })
  },

  forgetPassword() {
    const phone = this.data.loginForm.phone || ''
    this.setData({
      mode: 'reset',
      'resetForm.phone': phone,
      'resetForm.password': '',
      'resetForm.passwordConfirm': ''
    })
  },

  async handleResetPassword() {
    if (!this.data.agreed) {
      wx.showToast({ title: '请先同意服务协议', icon: 'none' })
      return
    }
    const { phone, password, passwordConfirm } = this.data.resetForm
    if (!phone || !password || !passwordConfirm) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' })
      return
    }
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    if (password.length < 6) {
      wx.showToast({ title: '密码至少6位', icon: 'none' })
      return
    }
    if (password !== passwordConfirm) {
      wx.showToast({ title: '两次输入的密码不一致', icon: 'none' })
      return
    }
    this.setData({ loading: true })
    try {
      const res = await app.request({
        url: '/auth/reset-password',
        method: 'POST',
        data: { phone, password }
      })
      if (res.code === 200) {
        wx.showToast({ title: '密码已重置，请登录', icon: 'success' })
        this.setData({
          mode: 'login',
          'loginForm.phone': phone,
          'loginForm.password': '',
          resetForm: { phone: '', password: '', passwordConfirm: '' }
        })
      } else {
        wx.showToast({ title: res.message || '重置失败', icon: 'none' })
      }
    } catch (err) {
      let msg = '网络错误'
      if (err && typeof err === 'object') {
        msg = err.message || err.msg || msg
      }
      wx.showToast({ title: msg, icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  }
})