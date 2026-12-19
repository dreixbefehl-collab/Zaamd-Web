// Release switches are server configuration only. Keep settlement enabled
// while pausing new broadcasts; do not use the test switches in production.
export const arenaPrerequisites=env=>env.REAR_SOCIAL_ENABLED==='1'&&env.REAR_HOME_PREVIEW==='1'&&env.GAMER_SAFEFOCUS_ENABLED==='1'&&env.LEVEL_SELECT_ENABLED==='1';
export const arenaEnabled=env=>arenaPrerequisites(env)&&(env.ARENA_RELEASE_ENABLED==='1'||env.ARENA_PREVIEW_ENABLED==='1');
export const expectEnabled=env=>arenaEnabled(env)&&(env.ARENA_RELEASE_ENABLED==='1'||env.ARENA_PREVIEW_ENABLED==='1'&&env.ARENA_EXPECT_TEST_ENABLED==='1');
export const cpuArenaEnabled=env=>expectEnabled(env)&&(env.ARENA_RELEASE_ENABLED==='1'?env.ARENA_CPU_RELEASE_ENABLED==='1':env.ARENA_CPU_TEST_ENABLED==='1');
export const arenaAcceptsNew=env=>arenaEnabled(env)&&env.ARENA_PAUSE_NEW!=='1';
export const cpuArenaAcceptsNew=env=>cpuArenaEnabled(env)&&arenaAcceptsNew(env)&&env.ARENA_CPU_PAUSE_NEW!=='1';

// Fumblez remains disabled until the integrated Worker and site are ready.
export const fumblezEnabled=env=>expectEnabled(env)&&env.FUMBLEZ_RELEASE_ENABLED==='1';
export const fumblezLegacyClosing=env=>env.FUMBLEZ_LEGACY_CLOSING==='1';
export const fumblezAcceptsNew=env=>fumblezEnabled(env)&&arenaAcceptsNew(env)&&env.FUMBLEZ_PAUSE_NEW!=='1'&&!fumblezLegacyClosing(env);
// Allow existing runs to finish and existing arena stakes to settle. Do not
// start a new run, arena entry, or ownership exchange during the cutover.
export function legacyFumblezModeAllowed(env,action,mode){
 if(!fumblezLegacyClosing(env))return true;
 if(action==='fumblez-shop')return mode==='read';
 if(action==='fumblez-streak')return ['read','ranking','finish','end','checkpoint'].includes(mode);
 if(action==='fumblez-entry')return ['read','disable'].includes(mode);
 return true;
}

export const fumblezExpansionEnabled=env=>fumblezEnabled(env)&&env.FUMBLEZ_EXPANSION_ENABLED==='1';

// Enable v4 only after the client, replay and server have passed integration tests.
export const fumblezCustomizationEnabled=env=>fumblezExpansionEnabled(env)&&env.FUMBLEZ_CUSTOMIZATION_ENABLED==='1';
export const fumblezPatchesEnabled=env=>fumblezCustomizationEnabled(env)&&env.FUMBLEZ_PATCHES_ENABLED==='1';
export const fumblezCpuCustomizationEnabled=env=>fumblezPatchesEnabled(env)&&['1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16','17','18','19','20','21'].includes(env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED);
export const fumblezRulesVersion=env=>fumblezCpuCustomizationEnabled(env)?(env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='21'?26:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='20'?25:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='19'?24:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='18'?23:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='17'?22:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='16'?21:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='15'?20:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='14'?19:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='13'?18:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='12'?17:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='11'?16:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='10'?15:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='9'?14:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='8'?13:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='7'?12:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='6'?11:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='5'?10:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='4'?9:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='3'?8:env.FUMBLEZ_CPU_CUSTOMIZATION_ENABLED==='2'?7:6):fumblezPatchesEnabled(env)?5:fumblezCustomizationEnabled(env)?4:fumblezExpansionEnabled(env)?3:1;
