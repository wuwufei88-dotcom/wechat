const baseUrl = "http://localhost:5000";
// const baseUrl = "http://192.168.136.1:5000";

function request(url, data = {}, method) {
	return new Promise((resolve, reject) => {
		fetch(baseUrl + url, {
				method: method,
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify(data)
			}).then(res => res.json())
			.then(resData => {
				if (resData.code === 200) {
					resolve(resData);
				} else {
					resolve(resData);
				}
			})
			.catch(err => {
				reject(err);
			});
	});
}
// 自定义showToast的提示框
function showToast(title, icon = 'success') {
	// 简单实现，可根据需求美化
	const toast = document.createElement('div');
	// 图标 + 文字
	let iconText = icon === 'success' ? '✅ ' : '❌ ';
	// 背景色
	let bgColor = icon === 'success' ? 'rgba(36, 182, 63, 0.6)' : 'rgba(218, 57, 57, 0.6)';

	toast.style.cssText = `
		position: fixed;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		padding: 10px 20px;
		background: ${bgColor};
		color: #fff;
		border-radius: 8px;
		z-index: 9999;
		font-size: 14px;
		display: flex;
		align-items: center;
		gap: 8px;
		`;
	toast.textContent = iconText + title;
	document.body.appendChild(toast);
	setTimeout(() => {
		document.body.removeChild(toast);
	}, 2000);
}

window.request = request;
window.baseUrl = baseUrl;
window.showToast = showToast;