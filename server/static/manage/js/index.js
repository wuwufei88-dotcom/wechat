// 从URL获取登录传来的用户名
const params = new URLSearchParams(location.search);
const username = decodeURIComponent(params.get('username')) || '';
const defaultMenu = params.get('menu') || 'car_list'; // 有menu就用，没有默认车辆页

// 全局状态变量
let isCollapsed = false; // 侧边栏是否收起
let carMenuOpen = true; // 车辆子菜单是否展开
let orderMenuOpen = true; // 订单子菜单是否展开
let lastCarId = null; // 保存最后一条车辆的 ID

// 全局数据存储
let adminInfo = {},
	carList = [],
	orderList = [],
	announceList = [];

let selectedIds = [],
	isAllSelected = false,
	showCheckboxes = false,
	showPassword = false,
	showReportdata = false; // 营收报表是否生成

// 工具函数：简化DOM获取
function $(id) {
	return document.getElementById(id);
}

function $$(sel) {
	return document.querySelectorAll(sel);
}

// 侧边栏折叠/展开
function toggleSidebar() {
	isCollapsed = !isCollapsed;
	$('sidebar').classList.toggle('sidebar-collapsed', isCollapsed);
	$('globalIcon').textContent = isCollapsed ? '>' : '<';
}

// 子菜单展开/折叠
function toggleSubMenu(type) {
	// 侧边栏收起时，禁止操作子菜单
	if (isCollapsed) return;

	if (type === 'car') {
		carMenuOpen = !carMenuOpen;
		$('sub-car').style.display = carMenuOpen ? 'block' : 'none';
		$('carIcon').textContent = carMenuOpen ? '∧' : '∨';
	} else if (type === 'order') {
		orderMenuOpen = !orderMenuOpen;
		$('sub-order').style.display = orderMenuOpen ? 'block' : 'none';
		$('orderIcon').textContent = orderMenuOpen ? '∧' : '∨';
	}
}

// 菜单切换核心逻辑
function switchMenu(key) {

	// 移除所有菜单高亮
	$$('.menu-item, .sub-menu-item').forEach(el => el.classList.remove('active'));

	// 给当前点击的菜单加高亮
	const el = document.querySelector(`[data-key="${key}"]`);
	if (el) el.classList.add('active');

	// 根据菜单key，切换页面标题和内容
	if (key === 'profile') {
		$('pageTitle').textContent = '个人中心';
		getAdminInfo();
		showTab('content-profile');
	} else if (key === 'car_list') {
		$('pageTitle').textContent = '车辆信息管理';
		getCarList();
		showTab('content-car');
	} else if (key === 'report') {
		$('pageTitle').textContent = '营收分析';
		showTab('content-report');
	} else if (key === 'announce') {
		$('pageTitle').textContent = '公告管理';
		getAnnounceList();
		showTab('content-announce');
	} else {
		// 订单类菜单
		const menuText = document.querySelector(`[data-key="${key}"]`).textContent;
		$('pageTitle').textContent = menuText;
		getOrderList(menuText);
		showTab('content-order');
	}
}

// 切换页面内容（隐藏所有，只显示当前）
function showTab(id) {
	$$('.tab-content').forEach(tab => {
		tab.style.display = 'none';
	});
	$(id).style.display = 'block';
}

// 退出登录
function logout() {
	if (confirm('确定要退出登录吗？')) {
		// 跳转到登录页面
		location.href = '/static/manage/pages/admin_login.html';
	}
}

// 获取管理员个人信息
async function getAdminInfo() {
	if (!username) {
		showToast('请先登录', 'error');
		return;
	}

	try {
		const res = await request('/api/manage/person/query_admin', {
			username
		}, 'POST');
		adminInfo = res.data || {};

		// 渲染个人信息到页面
		$('admin_username').textContent = adminInfo.name || '';
		$('admin_password').textContent = showPassword ? adminInfo.password : '******';
		$('admin_type').textContent = adminInfo.type || '未填写';
		$('admin_call').textContent = adminInfo.phone || '未填写';
		$('admin_address').textContent = adminInfo.address || '未填写';
		$('admin_intro').textContent = adminInfo.introduce || '这家伙很懒，什么都没留下~';

		// 头像处理
		$('avatar').src = adminInfo.logo ?
			`${baseUrl}/static/manage/img/${adminInfo.logo}` :
			'/static/manage/img/avatar/default_avatar.png';
	} catch (err) {
		console.error('获取个人信息失败:', err);
		showToast('获取信息失败', 'error');
	}
}

// 显示/隐藏密码
function togglePassword() {
	// 睁眼SVG
	const openEye = `
	<svg width="24" height="20" viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2">
		<path d="M2 12 A 11 6 0 0 1 24 12" />
		<circle cx="13" cy="15" r="4" fill="none" />
	</svg>`;

	// 闭眼SVG
	const closedEye = `
	<svg width="24" height="20" viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2">
		<path d="M2 12 A 11 6 0 0 1 24 12" />
		<circle cx="13" cy="15" r="4" fill="none" />
		<path d="M3 3 L21 23" />
	</svg>`;
	showPassword = !showPassword;
	$('admin_password').textContent = showPassword ? adminInfo.password : '******';
	$('togglePwd').innerHTML = showPassword ? openEye : closedEye;
}

// 注销账号功能
async function deleteAdmin() {
	// 弹出确认框
	if (!confirm('确定要注销当前账号吗？')) {
		return;
	}

	try {
		// 调用后端接口，通过用户名删除商户
		const res = await request('/api/manage/person/delete_admin', {
			username
		}, 'POST');

		if (res.code === 200) {
			showToast(res.msg, 'success');
			// 跳转到登录页
			setTimeout(() => {
				location.href = '/static/manage/pages/admin_login.html';
			}, 1500);
		} else {
			showToast(res.msg || '注销失败', 'error');
		}
	} catch (err) {
		console.error('注销账号失败:', err);
		showToast('注销失败，请重试', 'error');
	}
}

//个人信息修改页面跳转
function EditProfileBtn() {
	location.href = `/static/manage/pages/admininfor_alter.html?username=${encodeURIComponent(username)}`;
}

// 获取公告列表
async function getAnnounceList() {
	try {
		const res = await request('/api/manage/announce/query', {
			username
		}, 'POST');
		announceList = res.data || [];
		const body = $('announceListBody');
		body.innerHTML = '';

		//渲染公告列表
		announceList.forEach(item => {
			const row = document.createElement('tr');
			row.innerHTML = `
                <td>${item.Merchantname}</td>
                <td class="content-td">${item.content}</td>
                <td>${item.type === 'promo' ? '促销' : '通知'}</td>
                <td>${item.is_active == 1 ? '生效' : '失效'}</td>
                <td>${item.created_at}</td>
                <td>
                    <button class="btn-edit" onclick="openEditAnnounce(${item.id})">修改</button>
                    <button class="btn-delete" onclick="deleteAnnounce(${item.id})">删除</button>
                </td>
				`;
			body.appendChild(row);
		});
	} catch (err) {
		console.error('获取公告失败:', err);
		showToast('获取公告失败', 'error');
	}
}

//打开新增公告弹窗
function openAddAnnounce() {
	$('saveAnnounceBtn').textContent = '发布';
	$('modalTitle').textContent = '新增公告';
	$('username').value = username;
	$('modal').style.display = 'flex';
}

//打开修改公告弹窗
async function openEditAnnounce(id) {
	
	if (!id) {
		showToast("参数错误", "error");
		return;
	}
	try {
		const res = await request('/api/manage/announce/query_byid', {
			id
		}, 'POST');
		const data = res.data;
		$('saveAnnounceBtn').textContent = '保存';
		$('modalTitle').textContent = '修改公告';
		$('editId').value = id;
		$('username').value = data.Merchantname;
		$('content').value = data.content;
		$('type').value = data.type;
		$('is_active').value = data.is_active;
		$('modal').style.display = 'flex';
	} catch (err) {
		showToast("加载公告信息失败", "error");
	}

}

// 删除公告
async function deleteAnnounce(id) {
	if (!confirm('确定删除该公告？')) return;

	try {
		const res = await request('/api/manage/announce/delete', {
			id
		}, 'POST');
		if (res.code === 200) {
			showToast(res.msg, 'success');
			getAnnounceList(); // 刷新公告列表
		} else {
			showToast(res.msg || '删除失败', 'error');
		}
	} catch (err) {
		console.error('删除失败：', err);
		showToast('删除失败，请重试', 'error');
	}
}

// 保存公告
async function saveAnnounce() {
	const id = $('editId').value
	const content = $('content').value;
	const type = $('type').value;
	const is_active = $('is_active').value;

	// 前端校验
	if (!content) {
		showToast('请输入公告内容', 'error');
		return;
	}
	if (!type) {
		showToast('请选择公告类型', 'error');
		return;
	}
	if (!is_active) {
		showToast('请选择状态', 'error');
		return;
	}

	const url = id ? '/api/manage/announce/update' : '/api/manage/announce/add';
	const params = {
		id,
		username,
		content,
		type,
		is_active
	};
	try {
		const res = await request(url, params, 'POST');
		if (res.code === 200) {
			showToast(res.msg, "success");
			closeAnnounce();
			getAnnounceList();
		} else {
			showToast(res.msg || "修改失败", "error");
		}
	} catch (err) {
		console.error("新增/修改公告失败:", err);
		showToast("网络错误", "error");
	}

}

// 关闭弹窗
function closeAnnounce() {
	$('modal').style.display = 'none';
}

// 获取车辆列表
async function getCarList() {
	if (!username) {
		showToast('请先登录', 'error');
		setTimeout(() => {
			location.href = '/static/manage/pages/admin_login.html';
		}, 2000);
		return;
	}

	try {
		const res = await request('/api/manage/car/query_car', {
			username
		}, 'POST');
		carList = res.data || [];
		const body = $('carListBody');
		body.innerHTML = '';

		//获取最后一条车辆的 ID
		if (carList.length > 0) {
			lastCarId = carList[carList.length - 1].id; // 最后一条数据的 id
		} else {
			lastCarId = 0; // 没有车时给 0
		}

		// 渲染车辆列表
		carList.forEach(item => {
			const row = document.createElement('tr');
			row.innerHTML = `
        <td><input type="checkbox" class="car-checkbox" data-id="${item.id}"></td>
        <td>${item.Merchantname}</td>
        <td>${item.name}</td>
        <td>
        	<img src="${item.images ? `${baseUrl}/static/manage/img/${item.images}` : '/static/manage/img/car_images/default_car.jpeg'}" 
        	class="car-image" alt="车辆图片">
        </td>
        <td>${item.year}</td>
		<td>${item.seats}</td>
        <td>${item.fuel}</td>
		<td>${item.tags}</td>
		<td>${item.displacement}L</td>
		<td>¥${item.origin_price}/天</td>
		<td>${item.discount}折</td>
        <td>¥${item.price}/天</td>
		<td>${item.orders_count}</td>
		<td>${item.stock}</td>
        <td>${item.created_at}</td>
        <td>
        	<button class="btn-edit" onclick="goToEditPage(${item.id})">编辑</button>
        	<button class="btn-delete" onclick="deleteSingleCar(${item.id})">删除</button>
        </td>
		`;
			const box = row.querySelector('.car-checkbox');
			box.addEventListener('change', () => {
				const id = +box.dataset.id;
				const idx = selectedIds.indexOf(id);
				if (idx > -1) {
					selectedIds.splice(idx, 1);
				} else {
					selectedIds.push(id);
				}
				isAllSelected = selectedIds.length === carList.length;
				$('selectAllCar').checked = isAllSelected;
			});
			body.appendChild(row);
		});
		renderCarListCheckboxes();
	} catch (err) {
		console.error('获取车辆列表失败:', err);
		showToast('获取车辆列表失败', 'error');
	}
}

//车辆新增页面跳转
function AddCarBtn() {
	location.href = `/static/manage/pages/car_add.html?username=${encodeURIComponent(username)}&id=${lastCarId}`;
}

//全选框
function selectAllCar() {
	isAllSelected = $('selectAllCar').checked;
	if (isAllSelected) {
		selectedIds = carList.map(item => item.id);
	} else {
		selectedIds = [];
	}
	renderCarListCheckboxes();
}
//单选框
function renderCarListCheckboxes() {
	$$('.car-checkbox').forEach(box => {
		box.style.display = showCheckboxes ? 'inline-block' : 'none';
		const id = +box.dataset.id;
		box.checked = selectedIds.includes(id);
	});
	$('selectAllCar').style.display = showCheckboxes ? 'inline-block' : 'none';
	$('selectAllCar').checked = isAllSelected;
}

//车辆批量删除
async function BatchDeleteCar() {
	if (!showCheckboxes) {
		showCheckboxes = true;
		selectedIds = [];
		isAllSelected = false;
		renderCarListCheckboxes();
		showToast('请选择要删除的车辆', 'none');
		return;
	}

	if (selectedIds.length === 0) {
		showToast('请先选择车辆', 'none');
		return;
	}

	if (!confirm('确定删除选中的 ' + selectedIds.length + ' 项车辆吗？')) return;

	try {
		const res = await request('/api/manage/car/batch_delete_car', {
			ids: selectedIds
		}, 'POST');
		if (res.code === 200) {
			showCheckboxes = false;
			selectedIds = [];
			isAllSelected = false;
			getCarList();
			showToast(res.msg, 'success');
		} else {
			showToast(res.msg, 'error');
		}

	} catch (err) {
		console.error('批量删除失败:', err);
		showToast('删除失败', 'error');
	}
}

// 车辆编辑页面跳转，并传递车辆id
function goToEditPage(carId) {
	location.href = `/static/manage/pages/car_edit.html?id=${carId}&username=${encodeURIComponent(username)}`;
}

//车辆删除
async function deleteSingleCar(carId) {
	if (!confirm('确定要下架该车辆吗？')) return;

	try {
		const res = await request('/api/manage/car/delete_car', {
			id: carId
		}, 'POST');
		if (res.code === 200) {
			showToast(res.msg, 'success');
			getCarList(); // 刷新车辆列表
		} else {
			showToast(res.msg || '删除失败', 'error');
		}
	} catch (err) {
		console.error('删除失败：', err);
		showToast('删除失败，请重试', 'error');
	}
}

// 获取订单列表
async function getOrderList(situation) {
	try {

		const res = await request('/api/manage/order/query_order', {
			username,
			situation
		}, 'POST');

		orderList = res.data || [];
		const body = $('orderListBody');
		body.innerHTML = '';

		// 渲染订单列表
		orderList.forEach(item => {
			const row = document.createElement('tr');
			row.innerHTML = `
		<td><input type="checkbox" class="order-checkbox" data-id="${item.id}"></td>
        <td>${item.id}</td>
        <td>${item.Merchantname}</td>
        <td>${item.name}</td>
        <td>
        	<img src="${item.imagecar ? `${baseUrl}/static/manage/img/${item.imagecar}` : '/static/manage/img/car_images/default_car.jpeg'}" 
        	class="car-image" alt="车辆图片">
        </td>
        <td>${item.situation}</td>
        <td>${item.username}</td>
		<td>${item.start_date}</td>
        <td>${item.end_date}</td>
        <td>${item.total_days}</td>
        <td>${item.address}</td>
        <td>¥${item.total_price}</td>
        <td>${item.created_at}</td>
        <td>
        	<button class="btn-edit" onclick="goToAlterPage('${item.id}')">修改</button>
        	<button class="btn-delete" onclick="deleteSingleOrder('${item.id}')">删除</button>
        </td>
      `;
			const box = row.querySelector('.order-checkbox');
			box.addEventListener('change', () => {
				const id = box.dataset.id;
				const idx = selectedIds.indexOf(id);
				if (idx > -1) {
					selectedIds.splice(idx, 1);
				} else {
					selectedIds.push(id);
				}
				isAllSelected = selectedIds.length === orderList.length;
				$('selectAllOrder').checked = isAllSelected;
			});
			body.appendChild(row);
		});
		renderOrderListCheckboxes();
	} catch (err) {
		console.error('获取订单列表失败:', err);
		showToast('获取订单列表失败', 'error');
	}
}

//全选框
function selectAllOrder() {
	isAllSelected = $('selectAllOrder').checked;
	if (isAllSelected) {
		selectedIds = orderList.map(item => item.id);
	} else {
		selectedIds = [];
	}
	renderOrderListCheckboxes();
}
//单选框
function renderOrderListCheckboxes() {
	$$('.order-checkbox').forEach(box => {
		box.style.display = showCheckboxes ? 'inline-block' : 'none';
		const id = box.dataset.id;
		box.checked = selectedIds.includes(id);
	});
	$('selectAllOrder').style.display = showCheckboxes ? 'inline-block' : 'none';
	$('selectAllOrder').checked = isAllSelected;
}

//订单批量删除
async function BatchDeleteOrder() {
	if (!showCheckboxes) {
		showCheckboxes = true;
		selectedIds = [];
		isAllSelected = false;
		renderOrderListCheckboxes();
		showToast('请选择要删除的订单', 'none');
		return;
	}

	if (selectedIds.length === 0) {
		showToast('请先选择订单', 'none');
		return;
	}

	if (!confirm('确定删除选中的 ' + selectedIds.length + ' 项订单吗？')) return;

	try {
		const res = await request('/api/manage/order/batch_delete_order', {
			ids: selectedIds
		}, 'POST');

		// 获取当前页面标题文本
		const currentTitle = $('pageTitle').textContent.trim();

		if (res.code === 200) {
			showCheckboxes = false;
			selectedIds = [];
			isAllSelected = false;
			getOrderList(currentTitle); //刷新当前订单页面
			showToast(res.msg, 'success');
		} else {
			showToast(res.msg, 'error');
		}

	} catch (err) {
		console.error('批量删除失败:', err);
		showToast('删除失败', 'error');
	}
}

// 订单修改页面跳转，并传递车辆id
function goToAlterPage(orderId) {
	// 获取当前页面标题文本
	const currentTitle = $('pageTitle').textContent.trim();

	// 定义 中文标题 → 菜单key 的映射表
	const titleToMenuMap = {
		"全部订单": "order_all",
		"待支付订单": "order_pending_pay",
		"待取车订单": "order_pending_pick",
		"租赁中订单": "order_renting",
		"已完成订单": "order_completed",
		"已取消订单": "order_canceled",
		"已退款订单": "order_refunded"
	};
	// 通过标题拿到对应的英文 key
	const menu = titleToMenuMap[currentTitle];
	location.href =
		`/static/manage/pages/order_alter.html?id=${orderId}&menu=${menu}&username=${encodeURIComponent(username)}`;
}

//订单删除
async function deleteSingleOrder(orderId) {
	if (!confirm('确定要删除该订单吗？')) return;

	try {
		const res = await request('/api/manage/order/delete_order', {
			id: orderId
		}, 'POST');
		// 获取当前页面标题文本
		const currentTitle = $('pageTitle').textContent.trim();

		if (res.code === 200) {
			showToast(res.msg, 'success');
			getOrderList(currentTitle); //刷新当前订单页面
		} else {
			showToast(res.msg || '删除失败', 'error');
		}
	} catch (err) {
		console.error('删除失败：', err);
		showToast('删除失败，请重试', 'error');
	}
}

// 营收分析
async function startReport() {
	const btn = $('startBtn');
	btn.disabled = true;
	btn.textContent = "分析中...";

	try {
		const res = await request("/api/manage/report/analyze", {
			username,
			period: $('period').value
		}, "POST");

		if (res.code === 200) {
			showToast(res.msg, "success");
			btn.textContent = "重新分析";
			showReportdata = true;
			renderReport(res.data);
		} else if (res.code === 400) {
			btn.textContent = "重新分析";
			$('empty').style.display = 'block';
			$('result').style.display = 'none';
			$('empty').textContent = res.msg;
		} else {
			showToast(res.msg || "失败", "error");
		}
	} catch (e) {
		btn.textContent = "开始分析";
		$('empty').style.display = 'block';
		$('result').style.display = 'none';
		showToast("网络错误", "error");
	} finally {
		btn.disabled = false;
	}
}

// 渲染图表
function renderReport(data) {
	$('empty').style.display = 'none';
	$('result').style.display = 'block';

	$('total').textContent = '¥' + data.total_income;
	$('orders').textContent = data.total_orders;
	$('avg').textContent = '¥' + data.avg_income;
	$('suggest').textContent = data.suggestion;

	const t = Math.random();
	const template = $('template').value; // 获取当前选择的模板

	// 先隐藏所有图表
	$('chart1').style.display = 'none';
	$('chart2').style.display = 'none';
	$('chart3').style.display = 'none';

	if (template === 'default') {
		// 综合报表：显示全部
		$('chart1').style.display = 'block';
		$('chart2').style.display = 'block';
		$('chart3').style.display = 'block';
		$('img1').src = `../img/analysis/use_rate.png?${t}`;
		$('img2').src = `../img/analysis/favorite.png?${t}`;
		$('img3').src = `../img/analysis/fuel.png?${t}`;
	} else if (template === 'brand') {
		// 车型销量：只显示车辆相关
		$('chart1').style.display = 'block';
		$('chart2').style.display = 'block';
		$('img1').src = `../img/analysis/use_rate.png?${t}`;
		$('img2').src = `../img/analysis/favorite.png?${t}`;
	} else if (template === 'electric') {
		// 新能源占比：只显示能源图
		$('chart3').style.display = 'block';
		$('img3').src = `../img/analysis/fuel.png?${t}`;
	}
}

//下拉选择框
function optionReport() {
	if (showReportdata) {

		const t = Math.random();
		const template = $('template').value; // 获取当前选择的模板
		// 先隐藏所有图表
		$('chart1').style.display = 'none';
		$('chart2').style.display = 'none';
		$('chart3').style.display = 'none';

		if (template === 'default') {
			// 综合报表：显示全部
			$('chart1').style.display = 'block';
			$('chart2').style.display = 'block';
			$('chart3').style.display = 'block';
			$('img1').src = `../img/analysis/use_rate.png?${t}`;
			$('img2').src = `../img/analysis/favorite.png?${t}`;
			$('img3').src = `../img/analysis/fuel.png?${t}`;
		} else if (template === 'brand') {
			// 车型销量：只显示车辆相关
			$('chart1').style.display = 'block';
			$('chart2').style.display = 'block';
			$('img1').src = `../img/analysis/use_rate.png?${t}`;
			$('img2').src = `../img/analysis/favorite.png?${t}`;
		} else if (template === 'electric') {
			// 新能源占比：只显示能源图
			$('chart3').style.display = 'block';
			$('img3').src = `../img/analysis/fuel.png?${t}`;
		}
	} else {
		$('empty').textContent = "还没有生成多维度报表,请点击【开始分析】生成多维度报表！";
	}
}

// 页面加载完成后初始化所有事件
document.addEventListener('DOMContentLoaded', () => {
	// 绑定侧边栏折叠按钮
	$('collapseBtn').addEventListener('click', toggleSidebar);

	// 绑定车辆/订单主菜单点击（展开/折叠子菜单）
	$('menu-car').addEventListener('click', () => toggleSubMenu('car'));
	$('menu-order').addEventListener('click', () => toggleSubMenu('order'));

	// 绑定所有菜单点击事件（切换页面）
	$$('.menu-item, .sub-menu-item').forEach(el => {
		el.addEventListener('click', () => {
			const key = el.dataset.key;
			if (key) switchMenu(key);
		});
	});

	// 绑定密码显示/隐藏按钮
	$('togglePwd').addEventListener('click', togglePassword);

	// 默认打开车辆信息页面
	switchMenu(defaultMenu);

	// 车辆批量删除
	$('batchDeleteCar').addEventListener('click', BatchDeleteCar);
	// 订单批量删除
	$('batchDeleteOrder').addEventListener('click', BatchDeleteOrder);
	//车辆全选框勾选
	$('selectAllCar').addEventListener('change', selectAllCar);
	//订单全选框勾选
	$('selectAllOrder').addEventListener('change', selectAllOrder);
	// 绑定退出登录按钮
	$('logoutBtn').addEventListener('click', logout);
	// 绑定注销账号按钮
	$('deleteAdminBtn').addEventListener('click', deleteAdmin);
	//绑定个人信息修改按钮
	$('editProfileBtn').addEventListener('click', EditProfileBtn);
	//绑定车辆新增页面按钮
	$('addCarBtn').addEventListener('click', AddCarBtn);
	//营收分析
	$('startBtn').addEventListener('click', startReport);
	//绑定打开新增弹窗按钮
	$('addAnnounceBtn').addEventListener('click', openAddAnnounce);
	//公告发布/保存
	$('saveAnnounceBtn').addEventListener('click', saveAnnounce);
	//关闭弹窗
	$('cancelAnnounceBtn').addEventListener('click', closeAnnounce);
	//下拉选择框
	$('template').addEventListener('change', optionReport)
});