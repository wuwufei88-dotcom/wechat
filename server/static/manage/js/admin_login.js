// 页面加载完成后执行
document.addEventListener('DOMContentLoaded', function() {
	// 获取DOM元素
	const usernameInput = document.getElementById('username');
	const passwordInput = document.getElementById('password');
	const loginBtn = document.getElementById('loginBtn');
	const resetBtn = document.getElementById('resetBtn');

	// 登录按钮点击事件
	loginBtn.addEventListener('click', async function() {
		const username = usernameInput.value.trim();
		const password = passwordInput.value.trim();

		// 表单验证（和原逻辑完全一致）
		if (!username) {
			showToast('请输入商户名', 'error');
			return;
		}
		if (!password || password.length !== 6) {
			showToast('请输入6位的密码', 'error');
			return;
		}

		try {
			// 调用封装的request函数发起登录请求
			const res = await request('/api/manage/log/admin_login', {
				username,
				password
			}, 'POST');
			if (res.code === 200) {
				const merchant_name = res.data.name;
				console.log("商户名为：", merchant_name)
				// 登录成功提示
				showToast(res.msg, 'success');

				// 2秒后跳转到管理端主页index.html，携带用户名参数
				setTimeout(() => {
					window.location.href =
						`/static/manage/pages/index.html?username=${encodeURIComponent(merchant_name)}`;
				}, 2000);
			} else {
				showToast(res.msg || '登录失败', 'error');
			}
		} catch (err) {
			console.error('登录失败:', err);
			showToast(err.msg, 'error');
		}
	});

	// 重置按钮点击事件
	resetBtn.addEventListener('click', function() {
		usernameInput.value = '';
		passwordInput.value = '';
	});
});