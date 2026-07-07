# 图标文件说明

所有图标请放在本目录：`car_rental/assets/icons/`

建议尺寸：**81×81 像素**（小程序 tabBar 推荐），其他位置会按比例缩放。格式：**PNG**（可透明底）。

---

## 一、登录/注册页（「驭境出行」上方）

| 文件名 | 对应位置 |
|--------|----------|
| **logo.png** | 登录/注册页顶部、品牌名「驭境出行」上方的 Logo |

**使用位置**：`pages/login/login.wxml`

---

## 二、底部导航栏（TabBar）

每个 Tab 需要 **2 张图**：未选中 + 选中（高亮）。

| 文件名 | 对应 Tab |
|--------|----------|
| **home.png** | 首页（未选中） |
| **home-active.png** | 首页（选中） |
| **car.png** | 车辆（未选中） |
| **car-active.png** | 车辆（选中） |
| **cart.png** | 购物车（未选中） |
| **cart-active.png** | 购物车（选中） |
| **order.png** | 订单（未选中） |
| **order-active.png** | 订单（选中） |
| **profile.png** | 我的（未选中） |
| **profile-active.png** | 我的（选中） |

**配置位置**：`app.json` → `tabBar.list` 中的 `iconPath` / `selectedIconPath`。

---

## 三、「我的」页面

### 1. 订单快捷入口（我的订单下四个）

| 文件名 | 对应入口 |
|--------|----------|
| **order-unpaid.png** | 待支付 |
| **order-paid.png** | 待取车 |
| **order-using.png** | 使用中 |
| **order-done.png** | 已完成 |

### 2. 功能菜单（第一组）

| 文件名 | 对应入口 |
|--------|----------|
| **menu-address.png** | 地址管理 |
| **menu-favorites.png** | 我的收藏 |
| **menu-reviews.png** | 评价中心 |
| **menu-ai.png** | AI对话记录（也用于：车辆详情页「AI咨询」按钮、AI 聊天页小驭头像） |
| **menu-recharge.png** | 账户充值 |
| **menu-coupon.png** | 我的优惠券 |

### 3. 设置菜单（第二组）

| 文件名 | 对应入口 |
|--------|----------|
| **menu-notify.png** | 消息通知 |
| **menu-security.png** | 账号安全 |
| **menu-service.png** | 联系客服 |
| **menu-about.png** | 关于我们 |

**数据位置**：`pages/profile/profile.js` 中的 `orderEntries`、`menuItems`、`settingItems`（字段 `iconPath`）。  
**展示位置**：`pages/profile/profile.wxml`。

### 4. 车辆详情页底部操作栏

| 文件名 | 对应位置 |
|--------|----------|
| **menu-ai.png** | AI咨询（与「我的」- AI对话记录、AI 聊天页头像共用） |
| **menu-call.png** | 电话 |

**使用位置**：`pages/car-detail/car-detail.wxml` 底部栏。

---

## 汇总：需要准备的文件清单

```
assets/icons/
├── logo.png                    # 登录页 Logo（1 个）
├── home.png                    # TabBar 首页
├── home-active.png
├── car.png
├── car-active.png
├── cart.png
├── cart-active.png
├── order.png
├── order-active.png
├── profile.png
├── profile-active.png          # TabBar 共 10 个
├── order-unpaid.png            # 我的-订单入口
├── order-paid.png
├── order-using.png
├── order-done.png              # 共 4 个
├── menu-address.png            # 我的-功能/设置菜单
├── menu-favorites.png
├── menu-reviews.png
├── menu-ai.png
├── menu-recharge.png
├── menu-coupon.png
├── menu-notify.png
├── menu-security.png
├── menu-service.png
├── menu-about.png              # 共 10 个
├── menu-call.png               # 车辆详情页底部「电话」
└── ICONS_README.md             # 本说明（可保留）
```

**合计：1 + 10 + 4 + 10 + 1 = 26 个图标文件。**

替换时保持**文件名不变**，直接覆盖对应 PNG 即可生效。
