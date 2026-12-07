export const refreshGuardStyle='<style id="zaamd-refresh-guard">html,body{overscroll-behavior-y:none}</style>';
// A fully expanded same-origin iframe must pass vertical scrolling to its parent.
// The outermost protected page still blocks the browser's pull-to-refresh gesture.
export const refreshGuardFrameScript=`<script>(()=>{if(window.top===window)return;try{if(window.top.location.origin===location.origin&&window.top.document.getElementById('zaamd-refresh-guard'))document.getElementById('zaamd-refresh-guard')?.remove()}catch{}})();</script>`;
export function withRefreshGuard(html){return html.includes(refreshGuardStyle)?html:html.replace('</head>',refreshGuardStyle+refreshGuardFrameScript+'</head>')}
