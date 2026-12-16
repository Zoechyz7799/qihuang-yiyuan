/* Prefer device-supported capture settings; throttle analysis separately. */
(function(root){
  'use strict';
  async function open(isCurrent=()=>true){
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('请在支持摄像头的浏览器中单独打开本站 HTTPS 链接。');
    try{
      return await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:15}},audio:false});
    }catch(error){
      if(!isCurrent())throw Object.assign(new Error('开启请求已取消'),{name:'AbortError'});
      if(!['OverconstrainedError','ConstraintNotSatisfiedError'].includes(error.name))throw error;
      return navigator.mediaDevices.getUserMedia({video:true,audio:false});
    }
  }
  function notice(anchor){
    const panel=document.createElement('div');
    panel.className='camera-notice';
    panel.setAttribute('role','alert');
    panel.setAttribute('aria-atomic','true');
    anchor.after(panel);
    panel.innerHTML='<img src="assets/workbuddy/kanshan-sway-still.webp" alt=""><div><strong>刘看山提醒</strong>为了保护个人隐私，<span>本次采集不会上传到网络</span></div>';
    panel.scrollIntoView({block:'nearest',inline:'nearest'});
    return panel;
  }
  root.QimaiCameraAccess={open,notice};
})(typeof window==='undefined'?globalThis:window);
