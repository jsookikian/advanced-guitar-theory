import { createRoot } from "react-dom/client";
// Every part of Triad Pairs is the same page (../triad-pairs/lesson.tsx); it picks its part from this lesson's lesson.json ("series").
import App from "../triad-pairs/lesson";
document.body.style.margin = "0";
createRoot(document.getElementById("root")!).render(<App />);
