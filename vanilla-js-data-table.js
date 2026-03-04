class js_data_table {

    constructor(config) {
        this.container = document.querySelector(config.el);
        this.originalData = config.data;
        this.columns = config.columns;
        this.viewMode = config.viewMode === 'cards' ? 'cards' : 'table' || 'table';

        this.hiddenColumns = new Set();
        this.defaultHiddenColumns = new Set();

        const columnKeys = Object.keys(this.columns);
        if (columnKeys.length > 6) {
            columnKeys.forEach((key, index) => {
                if (index >= 6) {
                    this.hiddenColumns.add(key);
                    this.defaultHiddenColumns.add(key);
                }
            });
        }

        this.actions = config.actions || [];
        this.actionLabel = config.actionLabel || 'Acciones';
        this.globalActions = config.globalActions || [];
        this.useCheckboxes = config.useCheckboxes || false;
        this.showDynamicView = config.showDynamicView || false;

        this.sortKey = '';
        this.sortOrder = 'asc';

        this.defaultSortKey = this.sortKey;
        this.defaultSortOrder = this.sortOrder;

        this.selectedItems = new Set();
        this.searchTerm = '';
        this.currentSortKey = '';
        this.currentData = [];

        this.showLabels = true;
        if (typeof config.startWithLabels === 'boolean') this.showLabels = config.startWithLabels;
        this.searchTimer = null;

        this.cardSort1 = null;
        this.cardSort2 = null;

        this.enableFavorites = typeof config.favoritesId === 'string' && config.favoritesId !== '' ? true : false || false;
        this.storageKey = `table_favs_${this.createId(config.favoritesId)}`;
        this.favorites = JSON.parse(localStorage.getItem(this.storageKey)) || [];

        this.activeFavName = localStorage.getItem(`${this.storageKey}_active`) || null;

        if (this.activeFavName) {
            const fav = this.favorites.find(f => f.name === this.activeFavName);
            if (fav) {
                this.hiddenColumns = new Set(fav.hiddenColumns);
                this.sortKey = fav.sortKey;
                this.sortOrder = fav.sortOrder;
            }
        }

        this.init();
    }

    init() {
        if (!this.container) return;
        this.container.innerHTML = '';
        this.renderControls();
        this.cardsContainer = document.createElement('div');
        this.cardsContainer.className = 'dt-card-table-wrapper';
        this.container.appendChild(this.cardsContainer);
        this.update();
    }

    renderControls() {
        const controls = document.createElement('div');
        controls.className = 'dt-table-controls';

        //---------------------------------------------

        const searchWrapper = document.createElement('div');
        searchWrapper.className = 'dt-search-container';

        const input = document.createElement('input');
        input.placeholder = 'Buscar...';
        input.className = 'dt-search-input';

        const clearBtn = document.createElement('button');
        clearBtn.innerHTML = '&times;';
        clearBtn.className = 'dt-search-clear';

        //---------------------------------------------
        input.oninput = (e) => {
            this.searchTerm = e.target.value.toLowerCase();
            clearBtn.style.display = this.searchTerm ? 'block' : 'none';

            clearTimeout(this.searchTimer);
            this.searchTimer = setTimeout(() => {
                this.update();
            }, 300);
        };

        //---------------------------------------------
        clearBtn.onclick = () => {
            input.value = '';
            this.searchTerm = '';
            clearBtn.style.display = 'none';
            input.focus();
            clearTimeout(this.searchTimer);
            this.update();
        };

        searchWrapper.append(input, clearBtn);

        //---------------------------------------------

        const colSortSelect = document.createElement('select');
        colSortSelect.className = 'dt-search-input';
        colSortSelect.style.width = 'auto';
        colSortSelect.innerHTML = `<option value="">Sin orden</option>`;

        Object.entries(this.columns).forEach(([key, conf]) => {
            const label = typeof conf === 'object' ? conf.label : conf;
            colSortSelect.innerHTML += `<option value="${key}">${label}</option>`;
        });

        const dirSortSelect = document.createElement('select');
        dirSortSelect.className = 'dt-search-input';
        dirSortSelect.style.width = 'auto';
        dirSortSelect.innerHTML = `
              <option value="asc">Ascendente ↑</option>
              <option value="desc">Descendente ↓</option>
        `;

        const handleSortChange = () => {
            this.sortKey = colSortSelect.value;
            this.sortOrder = dirSortSelect.value;
            this.clearActiveFavorite();
            this.update();
        };

        colSortSelect.onchange = handleSortChange;
        dirSortSelect.onchange = handleSortChange;


        this.onSortUpdate = () => {
            colSortSelect.value = this.sortKey || "";
            dirSortSelect.value = this.sortOrder;
        };

        this.cardSort1 = colSortSelect;
        this.cardSort2 = dirSortSelect;

        //---------------------------------------------

        const exportBtn = document.createElement('button');
        exportBtn.textContent = 'Excel ⊞';
        exportBtn.className = 'dt-btn-export';
        exportBtn.onclick = () => this.exportToExcel();

        //---------------------------------------------
        const globalActionsWrapper = document.createElement('div');
        globalActionsWrapper.className = 'dt-global-actions';

        this.globalActions.forEach(action => {
            const btn = document.createElement('button');
            btn.title = 'Debe seleccionar filas de la tabla para activar este botón';
            btn.textContent = action.label;
            btn.className = `dt-btn-global ${action.className || ''}`;
            btn.onclick = () => {
                const selectedArray = Array.from(this.selectedItems);
                if (selectedArray.length === 0) return alert("No hay elementos seleccionados");
                action.callback(selectedArray);
            };
            globalActionsWrapper.appendChild(btn);
        });


        this.syncGlobalButtons();

        if (this.useCheckboxes) {
            this.selectAllBtn = document.createElement('button');
            this.selectAllBtn.className = 'dt-btn-select-all';
            this.selectAllBtn.onclick = () => this.toggleSelectAll();
            this.updateSelectAllButtonText();
            controls.appendChild(this.selectAllBtn);
        }

        //---------------------------------------------

        if (this.showDynamicView) {
            const btnView = document.createElement('button');
            btnView.className = 'dt-btn-view-mode';
            btnView.textContent = this.viewMode === 'cards' ? 'Ver como Tabla' : 'Ver como Tarjetas';
            btnView.onclick = () => {
                this.viewMode = this.viewMode === 'cards' ? 'table' : 'cards';
                btnView.textContent = this.viewMode === 'cards' ? 'Ver como Tabla' : 'Ver como Tarjetas';
                this.render(this.currentData);
            };
            controls.appendChild(btnView);
        }

        //---------------------------------------------

        if (this.viewMode === 'cards' || this.showDynamicView) {
            const btnLabels = document.createElement('button');
            btnLabels.className = 'dt-btn-toggle-labels';
            btnLabels.textContent = 'Etiquetas: OFF';

            btnLabels.onclick = () => {
                this.showLabels = !this.showLabels;

                if (this.showLabels) {
                    btnLabels.textContent = 'Etiquetas: ON';
                    btnLabels.classList.remove('active');
                } else {
                    btnLabels.textContent = 'Etiquetas: OFF';
                    btnLabels.classList.add('active');
                }

                this.update();
            };

            controls.append(btnLabels);
        }

        //---------------------------------------------

        const colSelector = document.createElement('div');
        colSelector.className = 'dt-column-selector';
        colSelector.innerHTML = `<button class="dt-btn-select-all">Columnas ⛯</button>`;

        const dropdown = document.createElement('div');
        dropdown.className = 'dt-column-dropdown';

        Object.entries(this.columns).forEach(([key, config]) => {
            const labelText = typeof config === 'object' ? config.label : config;

            const label = document.createElement('label');
            label.className = 'dt-column-opt';

            const chk = document.createElement('input');
            chk.type = 'checkbox';
            chk.checked = !this.hiddenColumns.has(key);
            chk.dataset.label = key;
            chk.onchange = () => {
                if (chk.checked) this.hiddenColumns.delete(key);
                else this.hiddenColumns.add(key);
                this.clearActiveFavorite();
                this.update();
            };

            label.append(chk, labelText);
            dropdown.appendChild(label);
        });

        colSelector.appendChild(dropdown);

        //-----------------------------------------------------------------------

        const btnReset = document.createElement('button');
        btnReset.className = 'dt-btn-select-all';
        btnReset.title = 'Reinciar vista de la tabla';
        btnReset.innerHTML = '⟲';

        btnReset.onclick = () => {

            this.selectedItems.clear();
            this.syncGlobalButtons();
            this.syncMasterCheckbox();

            this.searchTerm = '';
            const input = this.container.querySelector('.dt-search-input');
            if (input) {
                input.value = '';
                this.container.querySelector('.dt-search-clear').style.display = 'none';
            }

            this.hiddenColumns = new Set(this.defaultHiddenColumns);
            this.sortKey = this.defaultSortKey;
            this.sortOrder = this.defaultSortOrder;
            this.clearActiveFavorite();
            this.update();

        };


        //-----------------------------------------------------------------------

        this.counterEl = document.createElement('span');
        this.counterEl.className = 'dt-table-counter';
        this.counterEl.textContent = 'Cargando...';

        controls.append(searchWrapper, colSortSelect, dirSortSelect, exportBtn);

        if (this.globalActions.length > 0) controls.append(globalActionsWrapper);

        controls.append(colSelector);

        if (this.enableFavorites) {
            const btnFav = document.createElement('button');
            btnFav.className = 'dt-btn-fav';
            btnFav.innerHTML = 'Favoritos ★';
            btnFav.onclick = () => this.openFavoritesModal();
            controls.append(btnFav);
        }

        controls.append(btnReset);
        controls.append(this.counterEl);

        //---------------------------------------------

        this.container.prepend(controls);
    }

    render(data) {
        this.cardsContainer.innerHTML = '';

        if (this.viewMode === 'table') {
            this.renderAsTable(data);
            if (this.selectAllBtn) this.selectAllBtn.classList.add('dt-data-cards-hidden');
            if (this.cardSort1) this.cardSort1.classList.add('dt-data-cards-hidden');
            if (this.cardSort2) this.cardSort2.classList.add('dt-data-cards-hidden');
        } else {
            this.renderAsCards(data);
            if (this.selectAllBtn) this.selectAllBtn.classList.remove('dt-data-cards-hidden');
            if (this.cardSort1) this.cardSort1.classList.remove('dt-data-cards-hidden');
            if (this.cardSort2) this.cardSort2.classList.remove('dt-data-cards-hidden');
        }
    }

    renderAsTable(data) {
        const tableWrapper = document.createElement('div');
        tableWrapper.className = 'dt-table-responsive-container';

        const table = document.createElement('table');
        table.className = 'dt-classic-table';

        let theadHtml = document.createElement('thead');
        let trHead = document.createElement('tr');


        if (this.useCheckboxes) {
            const thCheck = document.createElement('th');
            const masterCb = document.createElement('input');
            masterCb.type = 'checkbox';
            masterCb.className = 'dt-card-checkbox';

            masterCb.checked = data.length > 0 && data.every(item => this.selectedItems.has(item));

            masterCb.onchange = (e) => {
                const isChecked = e.target.checked;
                const scrollPos = this.cardsContainer.scrollTop;
                data.forEach(item => {
                    if (isChecked) this.selectedItems.add(item);
                    else this.selectedItems.delete(item);
                });

                if (this.updateSelectAllButtonText) this.updateSelectAllButtonText();
                this.render(data);
                this.syncGlobalButtons();
                this.cardsContainer.scrollTop = scrollPos;
            };

            thCheck.appendChild(masterCb);
            trHead.appendChild(thCheck);
        }

        for (const [key, config] of Object.entries(this.columns)) {
            if (this.hiddenColumns.has(key)) continue;

            const label = typeof config === 'object' ? config.label : config;
            const th = document.createElement('th');
            th.className = 'dt-sort-header';
            th.textContent = label;

            if (this.sortKey === key) th.classList.add(this.sortOrder);

            th.onclick = () => {

                if (this.sortKey === key) {
                    if (this.sortOrder === 'asc') {
                        this.sortOrder = 'desc';
                    } else if (this.sortOrder === 'desc') {
                        this.sortKey = '';
                        this.sortOrder = 'asc';
                    }
                } else {
                    this.sortKey = key;
                    this.sortOrder = 'asc';
                }

                this.clearActiveFavorite();
                this.update();
            };

            trHead.appendChild(th);
        }

        if (this.actions.length > 0) trHead.insertAdjacentHTML('beforeend', `<th>${this.actionLabel}</th>`);

        theadHtml.appendChild(trHead);

        const tbody = document.createElement('tbody');
        data.forEach((item) => {
            const tr = document.createElement('tr');

            if (this.useCheckboxes) {
                const tdCheck = document.createElement('td');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.className = 'dt-card-checkbox';
                cb.checked = this.selectedItems.has(item);

                cb.onchange = (e) => {
                    if (e.target.checked) this.selectedItems.add(item);
                    else this.selectedItems.delete(item);

                    this.syncGlobalButtons();
                    this.syncMasterCheckbox();

                    if (this.updateSelectAllButtonText) this.updateSelectAllButtonText();
                };

                tdCheck.appendChild(cb);
                tr.appendChild(tdCheck);
            }


            for (const [key, config] of Object.entries(this.columns)) {
                if (this.hiddenColumns.has(key)) continue;
                const type = typeof config === 'object' ? config.type : 'text';
                const td = document.createElement('td');
                td.className = type === 'money' ? 'dt-text-right' : '';
                td.textContent = this.formatValue(item[key], type);
                tr.appendChild(td);
            }

            if (this.actions.length > 0) {
                const tdActions = document.createElement('td');
                const actionsWrapper = document.createElement('div');
                actionsWrapper.className = 'dt-card-row-actions';
                this.actions.forEach(action => {
                    const btn = document.createElement('button');
                    btn.textContent = action.label;
                    btn.className = `dt-btn-action ${action.className || ''}`;
                    btn.onclick = () => action.callback(item, this.originalData.indexOf(item));
                    actionsWrapper.appendChild(btn);
                });
                tdActions.appendChild(actionsWrapper);
                tr.appendChild(tdActions);
            }

            tbody.appendChild(tr);
        });

        table.appendChild(theadHtml);
        table.appendChild(tbody);
        tableWrapper.appendChild(table);
        this.cardsContainer.appendChild(tableWrapper);
    }

    renderAsCards(data) {

        this.cardsContainer.innerHTML = '';

        data.forEach((item) => {
            const card = document.createElement('div');
            card.className = 'dt-card-item';

            if (this.useCheckboxes) {
                const checkContainer = document.createElement('div');
                checkContainer.className = 'dt-card-checkbox-container';

                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.className = 'dt-card-checkbox';
                cb.checked = this.selectedItems.has(item);
                cb.onchange = () => {
                    if (cb.checked) this.selectedItems.add(item);
                    else this.selectedItems.delete(item);
                    this.syncGlobalButtons();
                    this.updateSelectAllButtonText();
                };

                const label = document.createElement('label');

                checkContainer.append(cb, label);
                card.appendChild(checkContainer);
            }


            let rowsHtml = '';
            for (const [key, config] of Object.entries(this.columns)) {
                if (this.hiddenColumns.has(key)) continue;

                const label = typeof config === 'object' ? config.label : config;
                const type = typeof config === 'object' ? config.type : 'text';
                const formatted = this.formatValue(item[key], type);
                const show_labels_class = this.showLabels === true ? '' : ' dt-labels-hidden';
                rowsHtml += `
                <div class="dt-card-row${show_labels_class}">
                  <span class="dt-card-label">${label}:</span>
                  <span class="dt-card-value ${type === 'money' ? 'dt-text-right' : ''}">${formatted}</span>
                </div>`;
            }

            const infoDiv = document.createElement('div');
            infoDiv.classList.add('dt-card-row-container');
            infoDiv.innerHTML = rowsHtml;

            if (this.actions.length > 0) this.renderActionsRow(infoDiv, item);

            card.appendChild(infoDiv);

            this.cardsContainer.appendChild(card);
        });
    }

    renderActionsRow(card, item) {
        const show_labels_class = this.showLabels === true ? '' : ' dt-labels-hidden';
        const actionRow = document.createElement('div');
        actionRow.className = 'dt-card-row' + show_labels_class;
        actionRow.innerHTML = `<span class="dt-card-label">${this.actionLabel}:</span>`;

        const actionsWrapper = document.createElement('div');
        actionsWrapper.className = 'dt-card-row-actions';

        this.actions.forEach(action => {
            const btn = document.createElement('button');
            btn.textContent = action.label;
            btn.className = `dt-btn-action ${action.className || ''}`;
            btn.onclick = () => action.callback(item, this.originalData.indexOf(item));
            actionsWrapper.appendChild(btn);
        });

        actionRow.appendChild(actionsWrapper);
        card.appendChild(actionRow);
    }

    formatValue(value, type) {

        if (value === null || value === undefined || value === '') return '-';


        if (type === 'date' || type === 'datetime') {
            const date = new Date(value);
            if (isNaN(date.getTime())) return value;

            const options = {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                ...(type === 'datetime' && { hour: '2-digit', minute: '2-digit' })
            };

            return new Intl.DateTimeFormat('es-CL', options).format(date);
        }

        const num = parseFloat(value);
        if (isNaN(num)) return value;

        if (type === 'money') {
            return new Intl.NumberFormat('es-CL', {
                style: 'currency',
                currency: 'CLP',
                minimumFractionDigits: 0
            }).format(num);
        }

        if (type === 'number') {
            return new Intl.NumberFormat('es-CL').format(num);
        }

        return value;

    }

    toggleSelectAll() {

        const allVisiblesSelected = this.currentData.every(item => this.selectedItems.has(item));

        if (allVisiblesSelected) {
            this.currentData.forEach(item => this.selectedItems.delete(item));
        } else {
            this.currentData.forEach(item => this.selectedItems.add(item));
        }

        this.updateSelectAllButtonText();
        this.render(this.currentData);
    }

    updateSelectAllButtonText() {
        if (!this.selectAllBtn) return;

        const allVisiblesSelected = this.currentData.length > 0 &&
            this.currentData.every(item => this.selectedItems.has(item));

        if (allVisiblesSelected) {
            this.selectAllBtn.textContent = 'Desmarcar visibles';
            this.selectAllBtn.classList.add('active');
        } else {
            this.selectAllBtn.textContent = 'Seleccionar visibles';
            this.selectAllBtn.classList.remove('active');
        }
    }

    update() {

        let data = this.originalData.filter(item =>
            Object.keys(this.columns).some(key =>
                String(item[key]).toLowerCase().includes(this.searchTerm)
            )
        );


        data = this.applySort(data);

        if (this.onSortUpdate) this.onSortUpdate();

        this.syncColumnCheckboxes();

        this.currentData = data;

        const total = this.originalData.length;
        const actual = this.currentData.length;
        this.counterEl.textContent = `Mostrando ${actual} de ${total}`;
        this.updateSelectAllButtonText();
        this.syncGlobalButtons();
        this.render(data);
    }

    exportToCSV() {

        const visibleKeys = Object.keys(this.columns).filter(key => !this.hiddenColumns.has(key));

        const headers = visibleKeys.map(key => {
            const config = this.columns[key];
            return typeof config === 'object' ? config.label : config;
        }).join(",");

        const rows = this.currentData.map(item => {
            return visibleKeys.map(key => `"${String(item[key] || "").replace(/"/g, '""')}"`).join(",");
        });

        const blob = new Blob(["\uFEFF" + [headers, ...rows].join("\n")], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `reporte_${Date.now()}.csv`;
        link.click();
    }

    exportToExcel() {

        if (typeof XLSX === 'undefined') return this.exportToCSV();

        const visibleKeys = Object.keys(this.columns).filter(key => !this.hiddenColumns.has(key));

        const datos = this.currentData.map(obj => {
            const newObj = {};
            for (const key in obj) {
                if (visibleKeys.includes(key)) {
                    const config = this.columns[key];
                    if (typeof config === 'object') newObj[key] = this.formatValue(obj[key], config.type);
                    else newObj[key] = obj[key];
                }
            }
            return newObj;
        });

        const ws = XLSX.utils.json_to_sheet(datos);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Datos");
        XLSX.writeFile(wb, `reporte_${Date.now()}.xlsx`);

    }

    applySort(data) {
        if (!this.sortKey) return [...data];

        const columnConfig = this.columns[this.sortKey];
        const type = typeof columnConfig === 'object' ? columnConfig.type : 'text';

        return data.sort((a, b) => {
            let valA = a[this.sortKey];
            let valB = b[this.sortKey];

            if (valA == null || valA === '') return 1;
            if (valB == null || valB === '') return -1;

            let comparison = 0;

            if (type === 'date' || type === 'datetime') {
                comparison = new Date(valA).getTime() - new Date(valB).getTime();
            } else if (typeof valA === 'number' && typeof valB === 'number') {
                comparison = valA - valB;
            } else {
                comparison = String(valA).localeCompare(String(valB));
            }

            return this.sortOrder === 'asc' ? comparison : -comparison;
        });
    }

    openFavoritesModal() {
        const overlay = document.createElement('div');
        overlay.className = 'dt-table-modal-overlay';
        overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

        const content = document.createElement('div');
        content.className = 'dt-table-modal-content';
        content.innerHTML = `
          <h3>Configuraciones Favoritas</h3>
          <div id="dt-fav-list">${this.favorites.length ? '' : '<p><small>No hay favoritos guardados.</small></p>'}</div>
          <input type="text" id="fav-name" placeholder="Nombre de vista..." style="width:100%; padding:8px; box-sizing:border-box">
          <button class="dt-btn-save-fav">Guardar configuración actual</button>
        `;

        const list = content.querySelector('#dt-fav-list');
        this.favorites.forEach((fav, index) => {
            const item = document.createElement('div');
            item.className = `dt-fav-item ${this.activeFavName === fav.name ? 'active' : ''}`;
            item.innerHTML = `<span style="width: 100%; cursor: pointer;">${fav.name}</span> <button style="color:red; border:none; background:none; cursor:pointer">×</button>`;

            item.querySelector('span').onclick = () => {
                this.hiddenColumns = new Set(fav.hiddenColumns);
                this.sortKey = fav.sortKey;
                this.sortOrder = fav.sortOrder;

                this.activeFavName = fav.name;
                localStorage.setItem(`${this.storageKey}_active`, fav.name);

                this.update();
                overlay.remove();
            };

            item.querySelector('button').onclick = (e) => {
                e.stopPropagation();
                this.favorites.splice(index, 1);
                localStorage.setItem(this.storageKey, JSON.stringify(this.favorites));
                this.openFavoritesModal();
                overlay.remove();
            };
            list.appendChild(item);
        });

        content.querySelector('.dt-btn-save-fav').onclick = () => {
            const name = content.querySelector('#fav-name').value;
            if (!name) return alert("Asigna un nombre");

            const newFav = {
                name,
                hiddenColumns: Array.from(this.hiddenColumns),
                sortKey: this.sortKey,
                sortOrder: this.sortOrder
            };

            this.favorites.push(newFav);
            localStorage.setItem(this.storageKey, JSON.stringify(this.favorites));
            this.activeFavName = newFav.name;
            localStorage.setItem(`${this.storageKey}_active`, newFav.name);
            this.update();
            overlay.remove();
            alert("Configuración guardada");
        };

        overlay.appendChild(content);
        document.body.appendChild(overlay);
    }

    clearActiveFavorite() {
        if (this.activeFavName) {
            this.activeFavName = null;
            localStorage.removeItem(`${this.storageKey}_active`);
            console.log("Configuración manual detectada: Favorito desactivado.");
        }
    }

    syncColumnCheckboxes() {

        const columnCheckboxes = this.container.querySelectorAll('.dt-column-dropdown input[type="checkbox"]');

        columnCheckboxes.forEach(checkbox => {
            const columnKey = checkbox.dataset.label;
            checkbox.checked = !this.hiddenColumns.has(columnKey);
        });
    }

    createId(idString) {
        let finalId = idString || '';
        return finalId;
    }

    syncGlobalButtons() {
        const globalButtons = this.container.querySelectorAll('.dt-btn-global');
        const hasSelection = this.selectedItems.size > 0;

        globalButtons.forEach(btn => {
            if (hasSelection) {
                btn.classList.remove('disabled');
            } else {
                btn.classList.add('disabled');
            }
        });
    }

    syncMasterCheckbox() {
        const masterCb = this.container.querySelector('thead input[type="checkbox"]');
        if (!masterCb) return;

        const allSelected = this.currentData.length > 0 &&
            this.currentData.every(item => this.selectedItems.has(item));

        masterCb.checked = allSelected;

        const someSelected = this.currentData.some(item => this.selectedItems.has(item));
        masterCb.indeterminate = someSelected && !allSelected;
    }


}