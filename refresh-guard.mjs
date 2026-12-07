export const refreshGuardStyle='<style id="zaamd-refresh-guard">html,body{overscroll-behavior-y:none}</style>';
export function withRefreshGuard(html){return html.includes(refreshGuardStyle)?html:html.replace('</head>',refreshGuardStyle+'</head>')}
