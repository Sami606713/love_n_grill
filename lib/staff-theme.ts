/** Shared by the staff theme switch (browser) and the staff layout's no-flash script. */
export const STAFF_THEME_KEY = "lng_staff_theme";

/** Runs before the first paint on a full page load, so there's no flash of the wrong theme. */
export const STAFF_THEME_SCRIPT = `try{var c=localStorage.getItem("${STAFF_THEME_KEY}");var d=c==="dark"||(c!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.staffTheme=d?"dark":"light"}catch(e){}`;
