/**
 * The opening reel on the front page: shown every time the front page is loaded
 * (a visit, a reload, /?intro from the footer). Moving around inside the site
 * never replays it, because the script below only runs on a full page load.
 * The reel itself is components/IntroReel.tsx.
 *
 * The decision is made by a tiny script in <head> before the first paint, so the
 * page never flashes before the reel covers it. It sets `data-intro` on <html>;
 * CSS shows the reel and holds the page still while that attribute is there.
 * It never plays by itself when the footer switch "Stop automatisk bevægelse" is on
 * (the motion boot script runs first), but "Start intro" in the footer (/?intro) is
 * the visitor's own request, so it plays then too. The system's reduce-motion
 * setting always wins.
 *
 * Desktop only. Every browser on iPhone and iPad runs on WebKit, which ran out of
 * layer memory on the reel (covers went missing, it froze), also in a lighter cut.
 * Phones, tablets and phone-sized windows get a short fade in from white instead,
 * like the blank page between two websites. The boot script marks them with
 * data-no-reel on every page, so the footer can hide "Start intro" there too.
 * It asks for a touch screen as the *main* pointer, so a laptop with a touch screen
 * keeps the reel. Phones and tablets are also recognised by name, and an iPad by its
 * touch points too, as iPadOS calls itself a Mac (and reports a fine pointer with a
 * trackpad attached); several checks, so one quirk can't let the reel through.
 */

export const INTRO_ATTR = "data-intro";
/** Set when the reel has ended, so the welcome hero can make its entrance (WelcomeHero.module.css). */
export const INTRO_DONE_ATTR = "data-intro-done";
/** Set instead of data-intro where the reel doesn't play; app/globals.css fades the page in from white. */
export const FADE_IN_ATTR = "data-fade-in";
/** Set on every page where the reel never plays; SiteFooter.module.css hides "Start intro" then. */
export const NO_REEL_ATTR = "data-no-reel";
const NO_REEL_MEDIA = "(pointer: coarse), (max-width: 699px)";

export const INTRO_BOOT_SCRIPT = `try{var d=document.documentElement,q=new URLSearchParams(location.search).has("intro"),n=matchMedia("${NO_REEL_MEDIA}").matches||/iPhone|iPad|iPod|Android/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform+navigator.userAgent);if(n)d.setAttribute("${NO_REEL_ATTR}","");if(location.pathname==="/"&&!location.hash&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&(q||!d.hasAttribute("data-stop-motion")))d.setAttribute(n?"${FADE_IN_ATTR}":"${INTRO_ATTR}","")}catch(e){}`;
