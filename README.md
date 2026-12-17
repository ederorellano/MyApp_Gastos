# 💸 MyApp Gastos

App web **simple, rápida e intuitiva** para registrar tus **ingresos y egresos** y entender en qué se va tu dinero.

## 📱 Usarla en el celular

**Abrí https://ederorellano.github.io/MyApp_Gastos/ en el celular** e instalala:

- **Android (Chrome):** tocá el botón **📲 Instalar** de arriba, o menú ⋮ → *Agregar a la pantalla principal* / *Instalar app*.
- **iPhone (Safari):** botón *Compartir* (□↑) → *Agregar a inicio*.

Queda como una app más: abre sin internet y **los datos se guardan sólo en tu teléfono** (nada se sube a ningún servidor).

> 💾 En **Ajustes → Respaldo de datos** descargá un respaldo de vez en cuando (mandátelo por WhatsApp o correo). Si cambiás de celular o borrás los datos del navegador, lo recuperás desde ahí.

**Pasar tus datos de la PC al celular:** abrí la app en la PC (`npm start` o `Abrir Gastos.bat`); la primera vez importa sola lo que tenías cargado. Después en *Ajustes → Descargar respaldo*, enviate el archivo y en el celular *Ajustes → ➕ Agregar datos de un respaldo* (suma lo de la PC a lo que ya tengas en el celular, sin borrar ni duplicar).

## ✨ Funcionalidades

- **Registro en segundos**: botón flotante ＋ → elegís Egreso/Ingreso, monto, categoría (con un toque) y listo.
- **Resumen mensual**: balance del mes, balance acumulado, total de ingresos y egresos.
- **Gráficos**: dona de gastos por categoría y barras comparativas de los últimos 6 meses.
- **Movimientos agrupados por día**, con búsqueda, filtro por tipo y por categoría. Tocá un movimiento para editarlo o eliminarlo.
- **Categorías personalizables** (ícono emoji + color). Vienen 15 categorías precargadas.
- **Exportar a CSV** y **respaldo / restauración** en JSON.
- **Funciona sin internet** (PWA instalable), **multi-moneda**, **modo oscuro** y diseño mobile-first.
- Atajos de teclado: `N` nuevo movimiento, `←` / `→` cambiar de mes.

## 🧱 Cómo está hecha

| Parte | Tecnología |
|------|------------|
| App | HTML + CSS + JavaScript, sin frameworks ni compilación (carpeta `docs/`) |
| Datos | `localStorage` del navegador (`docs/store.js`) |
| Sin conexión | Service worker (`docs/sw.js`) |
| Publicación | GitHub Pages, desde la carpeta `docs/` |
| Servidor opcional | Node.js 22+ con Express y SQLite (`src/`) para usarla en la PC |

## 💻 Usarla en la PC (opcional)

Requisito: **Node.js 22.13 o superior**.

```bash
git clone https://github.com/ederorellano/MyApp_Gastos.git
cd MyApp_Gastos
npm install
npm start
```

Abrí <http://localhost:3000>. En Windows también podés hacer doble clic en **`Abrir Gastos.bat`**.

```bash
npm run dev   # recarga automática al editar
npm test      # tests de la API del servidor
```

## 🔌 API REST del servidor (versión anterior, opcional)

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/transactions?month=AAAA-MM&type=&category_id=&q=` | Lista movimientos con filtros |
| POST | `/api/transactions` | Crea un movimiento `{ type, amount, date, category_id?, description? }` |
| PUT | `/api/transactions/:id` | Edita un movimiento |
| DELETE | `/api/transactions/:id` | Elimina un movimiento |
| GET | `/api/categories` | Lista categorías |
| POST | `/api/categories` | Crea categoría `{ name, type, icon?, color? }` |
| DELETE | `/api/categories/:id` | Elimina categoría (los movimientos quedan "Sin categoría") |
| GET | `/api/summary?month=AAAA-MM` | Totales, balance, gastos por categoría y tendencia de 6 meses |
| GET | `/api/export.csv` | Exporta movimientos (acepta los mismos filtros) |

`type` es `ingreso` o `egreso`.

## 📁 Estructura

```
├── docs/            # La app (index.html, styles.css, app.js, store.js, sw.js) — publicada en GitHub Pages
├── src/
│   ├── app.js       # Rutas de la API y validaciones
│   ├── db.js        # Esquema SQLite y categorías iniciales
│   └── server.js    # Punto de entrada
└── test/            # Tests de la API
```

## 📄 Licencia

MIT
