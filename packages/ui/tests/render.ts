import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/** A primitive's markup, as the server renders it. */
export const html = (el: ReactElement) => renderToStaticMarkup(el);
/** The class list of the first element in some markup. */
export const classes = (markup: string) => new Set((/class="([^"]*)"/.exec(markup)?.[1] ?? "").split(/\s+/).filter(Boolean));
