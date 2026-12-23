// R2-04 (auditoría, 2026-12-21): en el celu, un toque repetido sobre el botón de una hoja que acaba de cerrarse caía en la barra de abajo
// y cambiaba de sección sin querer. Se anota cuándo se cerró la última hoja para que la barra ignore los toques de ese instante.
let lastDialogClose = 0;
export const markDialogClosed = () => { lastDialogClose = Date.now(); };
export const dialogJustClosed = (ms = 400) => Date.now() - lastDialogClose < ms;
