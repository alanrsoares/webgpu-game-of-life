import { startApp } from "./start-app.ts";

void startApp().match(
  () => undefined,
  (error) => {
    console.error(error);
    const status = document.querySelector<HTMLElement>("#status");
    if (status) status.textContent = error.message;
  },
);
