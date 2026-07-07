document.addEventListener('DOMContentLoaded', function() {
	const username = document.getElementById('username');
	const password = document.getElementById('password');
	const confirmPwd = document.getElementById('confirmPwd');
	const registerBtn = document.getElementById('registerBtn');
	const resetBtn = document.getElementById('resetBtn');

	registerBtn.addEventListener('click', async function() {
		const user = username.value.trim();
		const pwd = password.value.trim();
		const confirm = confirmPwd.value.trim();

		if (!user) {
			showToast('请输入商户名', 'error');
			return;
		}
		if (!pwd || pwd.length !== 6) {
			showToast('请输入6位的密码', 'error');
			return;
		}
		if (pwd !== confirm) {
			showToast('两次密码输入不一致', 'error');
			return;
		}

		try {
			const res = await request('/api/manage/log/admin_register', {
				username: user,
				password: pwd,
				confirmPwd: confirm
			}, 'POST');
			if (res.code === 200) {
				showToast(res.msg, 'success'); //注册成功提示

				setTimeout(() => {
					location.href = '/static/manage/pages/admin_login.html';
				}, 1500);
			} else {
				showToast(res.msg || '注册失败', 'error');
			}
		} catch (err) {
			console.error('注册失败', err);
			showToast(err.msg, 'error');
		}
	});

	resetBtn.addEventListener('click', function() {
		username.value = '';
		password.value = '';
		confirmPwd.value = '';
	});
});