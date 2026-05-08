# vanilla-js-data-table-component
Vanilla Javascript data table component with customizable view

# 🗂️ vanilla-js-data-table.js

Una librería ligera y reactiva para gestionar tablas de datos con modo híbrido (Tabla/Tarjetas), filtrado inteligente y persistencia de vistas favoritas.

![Versión](https://img.shields.io/badge/version-1.0.0-blue)
![Licencia](https://img.shields.io/badge/license-MIT-green)

---

## 🚀 Características Principales

*   **Modo Híbrido:** Cambia entre vista de tabla tradicional y vista de tarjetas con un solo clic.
*   **Buscador con Debounce:** Filtrado optimizado que espera a que el usuario termine de escribir (300ms) para procesar los datos.
*   **Ordenamiento Cíclico Avanzado:** Soporta tres estados (**Ascendente → Descendente → Sin Orden**) haciendo clic en las cabeceras.
*   **Sistema de Favoritos:** Permite al usuario guardar sus configuraciones de visibilidad y orden en `localStorage`.
*   **Acciones Globales Inteligentes:** Botones que se habilitan/deshabilitan automáticamente según la selección de filas.
*   **Reseteo Maestro:** Botón para limpiar todos los filtros, órdenes y selecciones de un solo golpe.

---

## 🛠️ Instalación y Uso

### 1. Configuración del objeto
Instancia el componente pasando el contenedor y tu set de datos:

```javascript
const miTabla = new js_data_table ({
  el: '#mi-contenedor',
  data: listaDeObjetos,
  useCheckboxes: true,
  favoritesId: '0101', // Activa el modal de vistas guardadas
  columns: { //Aquí detallas cuales son los objetos del array que mostrarás como columnas.
    id: { label: 'ID', type: 'number' },
    name: { label: 'Usuario', type: 'text' },
    status: { label: 'Estado', type: 'text' }
  },
 actions: [ // Btones que aparecen en cada fila. El callback devuelve todos los datos de esa fila.
  {
    label: 'Nombre botón 1',
    className: 'btn-edit',
    callback: (item, idx) => funcionEjemplo(item['Rut'])
  },
  {
    label: 'Nombre botón 2',
    className: 'btn-edit',
    callback: (item, idx) => funcionEjemplo(item['nro_leg'])
  }
 ],
  globalActions: [ // Botones que actúan sobre seleccionados
    { 
      label: 'Exportar CSV', 
      className: 'btn-success', 
      callback: (items) => exportData(items) 
    }
  ]
});
````

| Propiedad | Tipo | Descripción |
| -------- | -------- | -------- |
| el | string | Selector CSS del elemento padre. |
| data | array | Array de objetos con la información a mostrar. |
| favoritesId | string | Define si se muestra el botón de vistas favoritas. |
| columns | object | Esquema de columnas (etiqueta y tipo de dato). |
