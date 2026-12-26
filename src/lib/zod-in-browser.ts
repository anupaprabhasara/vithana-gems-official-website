import { config } from "zod";

// Zod would try to compile code in the browser, which the content policy refuses and
// reports as an error. Its other way gives the same answers. Every file with rules that
// reach the browser imports this one. Passing Zod itself on from here would add 50 KB,
// because its unused parts could no longer be left out.
if (typeof window !== "undefined") config({ jitless: true });
