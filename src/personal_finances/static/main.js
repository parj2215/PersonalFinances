document.addEventListener("DOMContentLoaded", () => {

    // Shared elements

    const transactionModal = document.getElementById("transaction-modal");
    const contractModal = document.getElementById("contract-modal");
    const priceModal = document.getElementById("price-modal");
    const transactionForm = document.getElementById("transaction-form");
    const contractForm = document.getElementById("contract-form");
    const priceForm = document.getElementById("price-form");
    const csrfToken = document.querySelector('meta[name="csrf-token"]').content;
    let categories = [];

    // Dark confirmation dialog, accessible from existing async handlers.
    function uiConfirm(message) {
        const dialog = document.getElementById("confirm-dialog");
        const yes = document.getElementById("confirm-yes");
        const no = document.getElementById("confirm-no");
        document.getElementById("confirm-dialog-text").textContent = message;
        return new Promise(resolve => {
            let settled = false;
            function finish(value) {
                if (settled) return;
                settled = true;
                dialog.close();
                resolve(value);
            }
            yes.onclick = () => finish(true);
            no.onclick = () => finish(false);
            dialog.addEventListener("close", () => finish(false), { once: true });
            dialog.showModal();
        });
    }
    function uiNotify(message, kind = "error") {
        const region = document.getElementById("toast-region");
        const toast = document.createElement("div");
        toast.className = `toast ${kind}`;
        toast.textContent = message;
        region.appendChild(toast);
        setTimeout(() => toast.remove(), 5000);
    }

    // Helpers

    function localDateString() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(
            now.getMonth() + 1
        ).padStart(2, "0");
        const day = String(
            now.getDate()
        ).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }
    function centsToEuros(cents) {
        return (
            Number(cents) / 100
        ).toFixed(2);
    }
    function populateSelect(
        select,
        items,
        placeholder
    ) {
        select.replaceChildren(
            new Option(placeholder, "")
        );
        items.forEach(item => {
            select.add(
                new Option(
                    item.name,
                    item.id
                )
            );
        });
    }
    function showError(
        elementId,
        message
    ) {
        const element = document.getElementById(elementId);
        if (!element) {
            return;
        }
        element.textContent = message;
        element.hidden = !message;
    }
    async function apiRequest(
        url,
        method = "GET",
        data = null
    ) {
        const options = {
            method,
            headers: {
                "X-CSRF-Token": csrfToken
            }
        };
        if (data !== null) {
            options.headers["Content-Type"] =
                "application/json";
            options.body = JSON.stringify(data);
        }
        const response = await fetch(
            url,
            options
        );
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || "Request failed");
        }
        return result;
    }
    async function loadFormOptions() {
        const response = await fetch("/api/form-options");
        if (!response.ok) {
            throw new Error("Could not load accounts and categories");
        }
        const data = await response.json();
        categories = data.categories;
        const accountSelects = [
            document.getElementById("from-account"),
            document.getElementById("to-account"),
            document.getElementById("contract-account")
        ];
        accountSelects.forEach(select => {
            populateSelect(
                select,
                data.accounts,
                "Select account"
            );
        });
    }

    // Transaction form

    const transactionType = document.getElementById("transaction-type");
    const transactionCategory = document.getElementById("transaction-category");
    const fromAccount = document.getElementById("from-account");
    const toAccount = document.getElementById("to-account");
    function updateTransactionFields() {
        const type = transactionType.value;
        const categoryGroup = document.getElementById("category-group");
        const fromGroup = document.getElementById("from-account-group");
        const toGroup = document.getElementById("to-account-group");
        categoryGroup.hidden = type === "transfer";
        fromGroup.hidden = type === "income";
        toGroup.hidden = type === "expense";
        transactionCategory.required =
            type !== "transfer";
        fromAccount.required =
            type !== "income";
        toAccount.required =
            type !== "expense";
        const matchingCategories = categories.filter(category => category.type === type);
        populateSelect(
            transactionCategory,
            matchingCategories,
            "Select category"
        );
    }
    transactionType.addEventListener(
        "change",
        updateTransactionFields
    );

    // Open transaction modal

    async function openTransactionModal(record = null) {
        try {
            await loadFormOptions();
            transactionForm.reset();
            delete transactionForm.dataset.editId;
            document.getElementById("transaction-date").value = localDateString();
            showError(
                "transaction-error",
                ""
            );
            if (record) {
                transactionForm.dataset.editId =
                    record.id;
                document.getElementById("transaction-modal-title").textContent = "Edit Transaction";
                transactionForm.elements["date"].value =
                    record.date;
                transactionForm.elements["description"].value =
                    record.description;
                transactionType.value =
                    record.type;
                transactionForm.elements["amount"].value =
                    centsToEuros(record.amount_cents);
                updateTransactionFields();
                transactionCategory.value =
                    record.category_id ?? "";
                fromAccount.value =
                    record.from_account_id ?? "";
                toAccount.value =
                    record.to_account_id ?? "";
            } else {
                document.getElementById("transaction-modal-title").textContent = "Add Transaction";
                transactionType.value = "expense";
                updateTransactionFields();
            }
            transactionModal.showModal();
        } catch (error) {
            uiNotify(error.message);
        }
    }
    document.querySelectorAll(".open-transaction-modal").forEach(button => {
        button.addEventListener("click", () => {
            openTransactionModal();
        });
    });
    document.querySelectorAll(".edit-transaction").forEach(button => {
        button.addEventListener("click", () => {
            const record = JSON.parse(button.dataset.record);
            openTransactionModal(record);
        });
    });

    // Save transaction

    transactionForm.addEventListener(
        "submit",
        async event => {
            event.preventDefault();
            showError(
                "transaction-error",
                ""
            );
            const data = Object.fromEntries(
                new FormData(transactionForm).entries()
            );
            const editId =
                transactionForm.dataset.editId;
            const url = editId
                ? `/api/transactions/${editId}`
                : "/api/transactions";
            const method = editId
                ? "PUT"
                : "POST";
            const submitButton =
                transactionForm.querySelector('button[type="submit"]');
            submitButton.disabled = true;
            try {
                await apiRequest(
                    url,
                    method,
                    data
                );
                transactionModal.close();
                window.location.reload();
            } catch (error) {
                showError(
                    "transaction-error",
                    error.message
                );
            } finally {
                submitButton.disabled = false;
            }
        }
    );

    // Delete transaction

    document.querySelectorAll(".delete-transaction").forEach(button => {
        button.addEventListener(
            "click",
            async () => {
                const id = button.dataset.id;
                if (!await uiConfirm("Delete this transaction?")) {
                    return;
                }
                try {
                    await apiRequest(
                        `/api/transactions/${id}`,
                        "DELETE"
                    );
                    window.location.reload();
                } catch (error) {
                    uiNotify(error.message);
                }
            }
        );
    });

    // Contract form

    const contractType = document.getElementById("contract-type");
    const contractCategory = document.getElementById("contract-category");
    const contractAmount = document.getElementById("contract-amount");
    function updateContractCategories() {
        const matchingCategories = categories.filter(
            category => (
                category.type === contractType.value
            )
        );
        populateSelect(
            contractCategory,
            matchingCategories,
            "Select category"
        );
    }
    contractType.addEventListener(
        "change",
        updateContractCategories
    );

    // Open contract modal

    async function openContractModal(record = null) {
        try {
            await loadFormOptions();
            contractForm.reset();
            delete contractForm.dataset.editId;
            showError(
                "contract-error",
                ""
            );
            contractForm.elements["start_date"].value =
                localDateString();

            // Amount can be entered for new contracts.
            //
            // Existing contract prices are managed
            // through the Change Price popup.

            contractAmount.readOnly = false;
            contractAmount.title = "";
            if (record) {
                contractForm.dataset.editId =
                    record.id;
                document.getElementById("contract-modal-title").textContent = "Edit Contract";
                contractForm.elements["name"].value =
                    record.name;
                contractType.value =
                    record.type;
                contractAmount.value = centsToEuros(record.current_amount_cents);
                contractAmount.readOnly = true;
                contractAmount.title =
                    "Use Change Price to modify contract prices";
                contractForm.elements["frequency"].value =
                    record.frequency;
                contractForm.elements["start_date"].value =
                    record.start_date;
                contractForm.elements["end_date"].value =
                    record.end_date ?? "";
                contractForm.elements["notes"].value =
                    record.notes ?? "";
                updateContractCategories();
                contractCategory.value =
                    record.category_id;
                contractForm.elements["account_id"].value =
                    record.account_id;
            } else {
                document.getElementById("contract-modal-title").textContent = "Add Contract";
                contractType.value = "expense";
                updateContractCategories();
            }
            contractModal.showModal();
        } catch (error) {
            uiNotify(error.message);
        }
    }
    document.querySelectorAll(".open-contract-modal").forEach(button => {
        button.addEventListener("click", () => {
            openContractModal();
        });
    });
    document.querySelectorAll(".edit-contract").forEach(button => {
        button.addEventListener("click", () => {
            const record = JSON.parse(button.dataset.record);
            openContractModal(record);
        });
    });

    // Save contract

    contractForm.addEventListener(
        "submit",
        async event => {
            event.preventDefault();
            showError(
                "contract-error",
                ""
            );
            const data = Object.fromEntries(
                new FormData(contractForm).entries()
            );
            const editId =
                contractForm.dataset.editId;
            const url = editId
                ? `/api/contracts/${editId}`
                : "/api/contracts";
            const method = editId
                ? "PUT"
                : "POST";
            const submitButton =
                contractForm.querySelector('button[type="submit"]');
            submitButton.disabled = true;
            try {
                await apiRequest(
                    url,
                    method,
                    data
                );
                contractModal.close();
                window.location.reload();
            } catch (error) {
                showError(
                    "contract-error",
                    error.message
                );
            } finally {
                submitButton.disabled = false;
            }
        }
    );

    // Delete contract

    document.querySelectorAll(".delete-contract").forEach(button => {
        button.addEventListener(
            "click",
            async () => {
                const id = button.dataset.id;
                const confirmed = await uiConfirm(
                    "Permanently delete this contract?\n\n" +
                    "Previously confirmed transactions " +
                    "will be preserved."
                );
                if (!confirmed) {
                    return;
                }
                try {
                    await apiRequest(
                        `/api/contracts/${id}`,
                        "DELETE"
                    );
                    window.location.reload();
                } catch (error) {
                    uiNotify(error.message);
                }
            }
        );
    });

    // Contract price history

    const priceHistoryBody = document.getElementById("price-history-body");
    function renderPriceHistory(prices) {
        priceHistoryBody.replaceChildren();
        if (prices.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 2;
            cell.className = "empty-message";
            cell.textContent =
                "No price history available.";
            row.appendChild(cell);
            priceHistoryBody.appendChild(row);
            return;
        }
        prices.forEach(price => {
            const row = document.createElement("tr");
            const dateCell = document.createElement("td");
            const amountCell = document.createElement("td");
            dateCell.textContent =
                price.valid_from;
            amountCell.textContent =
                `€${centsToEuros(price.amount_cents)}`;
            row.appendChild(dateCell);
            row.appendChild(amountCell);
            priceHistoryBody.appendChild(row);
        });
    }
    async function loadPriceHistory(contractId) {
        const result = await apiRequest(
            `/api/contracts/${contractId}/prices`
        );
        renderPriceHistory(result.prices);
    }

    // Open change price modal

    document.querySelectorAll(".change-contract-price").forEach(button => {
        button.addEventListener(
            "click",
            async () => {
                const contractId =
                    button.dataset.id;
                const contractName =
                    button.dataset.name;
                const currentAmount =
                    Number(button.dataset.amount);
                priceForm.reset();
                priceForm.dataset.contractId =
                    contractId;
                document.getElementById("price-contract-name").textContent = contractName;
                document.getElementById("new-contract-price").value = centsToEuros(currentAmount);
                document.getElementById("price-valid-from").value = localDateString();
                showError(
                    "price-error",
                    ""
                );
                priceHistoryBody.replaceChildren();
                priceModal.showModal();
                try {
                    await loadPriceHistory(contractId);
                } catch (error) {
                    showError(
                        "price-error",
                        error.message
                    );
                }
            }
        );
    });

    // Save contract price

    priceForm.addEventListener(
        "submit",
        async event => {
            event.preventDefault();
            showError(
                "price-error",
                ""
            );
            const contractId =
                priceForm.dataset.contractId;
            const data = Object.fromEntries(
                new FormData(priceForm).entries()
            );
            const submitButton =
                priceForm.querySelector('button[type="submit"]');
            submitButton.disabled = true;
            try {
                await apiRequest(
                    `/api/contracts/${contractId}/prices`,
                    "POST",
                    data
                );
                await loadPriceHistory(contractId);
                priceModal.close();
                window.location.reload();
            } catch (error) {
                showError(
                    "price-error",
                    error.message
                );
            } finally {
                submitButton.disabled = false;
            }
        }
    );

    // Edit account / edit category / confirm payment

    function bindEditDialog(selector, dialogId, formId, errorId, urlBase, fields) {
        const dialog = document.getElementById(dialogId);
        const form = document.getElementById(formId);
        document.querySelectorAll(selector).forEach(button => {
            button.addEventListener("click", () => {
                showError(errorId, "");
                form.elements.id.value = button.dataset.id;
                fields.forEach(([name, dataName, transform]) => {
                    form.elements[name].value = transform ? transform(button.dataset[dataName]) : button.dataset[dataName];
                });
                dialog.showModal();
            });
        });
        form.addEventListener("submit", async event => {
            event.preventDefault();
            const submit = form.querySelector('[type="submit"]');
            submit.disabled = true;
            try {
                const data = Object.fromEntries(new FormData(form).entries());
                await apiRequest(`${urlBase}/${data.id}`, "PUT", data);
                dialog.close();
                window.location.reload();
            } catch (error) {
                showError(errorId, error.message);
            } finally {
                submit.disabled = false;
            }
        });
    }
    bindEditDialog(".edit-account", "account-edit-dialog", "account-edit-form",
        "account-edit-error", "/api/accounts", [
            ["name", "name"],
            ["opening_balance", "balance", value => centsToEuros(Number(value))]
        ]);
    bindEditDialog(".edit-category", "category-edit-dialog", "category-edit-form",
        "category-edit-error", "/api/categories", [
            ["name", "name"], ["type", "type"]
        ]);
    const paymentDialog = document.getElementById("payment-dialog");
    const paymentForm = document.getElementById("payment-form");
    let selectedPayment = null;
    document.querySelectorAll(".confirm-payment").forEach(button => {
        button.addEventListener("click", () => {
            selectedPayment = { contractId: button.dataset.contractId, dueDate: button.dataset.date };
            document.getElementById("payment-due-label").textContent =
                `Payment due on ${selectedPayment.dueDate}`;
            paymentForm.elements.amount.value = centsToEuros(Number(button.dataset.amount));
            showError("payment-error", "");
            paymentDialog.showModal();
        });
    });
    paymentForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!selectedPayment) return;
        const submit = paymentForm.querySelector('[type="submit"]');
        submit.disabled = true;
        try {
            await apiRequest(`/api/contracts/${selectedPayment.contractId}/payments`, "POST", {
                due_date: selectedPayment.dueDate,
                override_amount: paymentForm.elements.amount.value
            });
            paymentDialog.close();
            window.location.reload();
        } catch (error) {
            showError("payment-error", error.message);
        } finally { submit.disabled = false; }
    });

    // Delete account

    document.querySelectorAll(".delete-account").forEach(button => {
        button.addEventListener(
            "click",
            async () => {
                const id = button.dataset.id;
                if (!await uiConfirm("Permanently delete this account?")) {
                    return;
                }
                try {
                    await apiRequest(
                        `/api/accounts/${id}`,
                        "DELETE"
                    );
                    window.location.reload();
                } catch (error) {
                    uiNotify(error.message);
                }
            }
        );
    });

    // Delete category

    document.querySelectorAll(".delete-category").forEach(button => {
        button.addEventListener(
            "click",
            async () => {
                const id = button.dataset.id;
                if (!await uiConfirm("Permanently delete this category?")) {
                    return;
                }
                try {
                    await apiRequest(
                        `/api/categories/${id}`,
                        "DELETE"
                    );
                    window.location.reload();
                } catch (error) {
                    uiNotify(error.message);
                }
            }
        );
    });

    // Backups
    document.getElementById("create-backup")?.addEventListener("click", async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            await apiRequest("/api/backups", "POST");
            window.location.reload();
        } catch (error) { uiNotify(error.message); }
        finally { button.disabled = false; }
    });
    document.querySelectorAll(".delete-backup").forEach(button => {
        button.addEventListener("click", async () => {
            if (!await uiConfirm(`Delete backup ${button.dataset.name}? This cannot be undone.`)) return;
            try {
                await apiRequest(`/api/backups/${encodeURIComponent(button.dataset.name)}`, "DELETE");
                window.location.reload();
            } catch (error) { uiNotify(error.message); }
        });
    });

    // Close dialogs

    document.querySelectorAll("[data-close-dialog]").forEach(button => {
        button.addEventListener("click", () => {
            button.closest("dialog").close();
        });
    });

// Native desktop folder actions (not exposed to a remote web browser).
document.querySelectorAll('.choose-folder').forEach(button => button.addEventListener('click', async () => {
    if (!window.pywebview?.api) return uiNotify('Folder browsing requires the Ubuntu desktop app. You can type a path instead.');
    const path = await window.pywebview.api.choose_directory();
    if (path) document.getElementById(button.dataset.field).value = path;
}));
document.querySelectorAll('.open-folder').forEach(button => button.addEventListener('click', async () => {
    if (!window.pywebview?.api) return uiNotify('Open folder is available only in the Ubuntu desktop app.');
    try { await window.pywebview.api.open_directory(button.dataset.path); }
    catch (error) { uiNotify(String(error)); }
}));

// Custom picker: text entry and clickable calendar for specific dates;
// separate month/year picker for dashboard/list filters.
function makePicker(input, monthOnly) {
    const wrapper = document.createElement('span');
    wrapper.className = 'picker-wrapper';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);
    const trigger = document.createElement('button');
    trigger.type = 'button'; trigger.className = 'picker-trigger secondary-button';
    trigger.textContent = '▦'; trigger.setAttribute('aria-label', 'Open calendar');
    wrapper.appendChild(trigger);
    const popup = document.createElement('div');
    popup.className = 'picker-popover'; popup.hidden = true;
    // Dialogs require the popup to remain inside the dialog's DOM subtree.
    wrapper.appendChild(popup);
    const parsed = input.value.match(/^(\d{4})-(\d{2})/);
    let year = parsed ? +parsed[1] : new Date().getFullYear();
    let month = parsed ? +parsed[2] - 1 : new Date().getMonth();
    let occupied = [];
    try { occupied = JSON.parse(input.dataset.occupiedMonths || '[]'); } catch (_) {}
    function close() { popup.hidden = true; }
    function pick(value) {
        input.value = value; input.dispatchEvent(new Event('change', { bubbles: true })); close();
    }
    function render() {
        popup.replaceChildren();
        const heading = document.createElement('div'); heading.className = 'picker-heading';
        const prev = document.createElement('button'); prev.textContent = '‹'; prev.type = 'button';
        const title = document.createElement('strong');
        title.textContent = monthOnly ? String(year) : new Date(year, month).toLocaleString('en', { month: 'long', year: 'numeric' });
        const next = document.createElement('button'); next.textContent = '›'; next.type = 'button';
        prev.onclick = () => { if (monthOnly) year--; else { month--; if (month < 0) { month=11; year--; } } render(); };
        next.onclick = () => { if (monthOnly) year++; else { month++; if (month > 11) { month=0; year++; } } render(); };
        heading.append(prev, title, next); popup.appendChild(heading);
        const grid = document.createElement('div'); grid.className = 'picker-grid';
        if (monthOnly) {
            for (let m = 0; m < 12; m++) {
                const key = `${String(year).padStart(4,'0')}-${String(m+1).padStart(2,'0')}`;
                const cell = document.createElement('button'); cell.type = 'button';
                cell.textContent = new Date(2024,m,1).toLocaleString('en',{month:'short'});
                cell.className = 'picker-cell' + (occupied.includes(key) ? '' : ' empty-month');
                cell.title = occupied.includes(key) ? 'Transactions recorded' : 'No transactions recorded';
                cell.onclick = () => pick(key); grid.appendChild(cell);
            }
        } else {
            const first = new Date(year,month,1).getDay();
            const offset = (first+6)%7;
            for (let i=0;i<offset;i++) grid.appendChild(document.createElement('span'));
            const count = new Date(year,month+1,0).getDate();
            for (let day=1;day<=count;day++) {
                const cell = document.createElement('button');cell.type='button'; cell.className='picker-cell';cell.textContent=day;
                cell.onclick = () => pick(`${String(year).padStart(4,'0')}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`);
                grid.appendChild(cell);
            }
        }
        popup.appendChild(grid);
    }
    trigger.onclick = () => { if (popup.hidden) { document.querySelectorAll('.picker-popover').forEach(p => p.hidden = true); render(); popup.hidden = false; } else close(); };
    if (monthOnly) input.addEventListener('click', () => trigger.click());
    document.addEventListener('click', event => { if (!wrapper.contains(event.target)) close(); });
    input.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
}
document.querySelectorAll('.date-picker').forEach(input => makePicker(input, false));
document.querySelectorAll('.month-picker').forEach(input => makePicker(input, true));

// Lightweight SVG pie charts: percentages and category/month names printed directly on slices.
function drawPie(element, rows) {
    if (!element) return;
    element.replaceChildren();
    const data = rows.filter(r => Number(r.value) > 0);
    const total = data.reduce((sum,r) => sum + Number(r.value), 0);
    if (!total) { element.textContent = 'No expenses recorded for this selection.'; return; }
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS,'svg');
    svg.setAttribute('viewBox','0 0 420 340');
    svg.setAttribute('role','img'); svg.setAttribute('aria-label','Pie chart: '+data.map(r=>`${r.label} ${(r.value/total*100).toFixed(1)}%`).join(', '));
    const cx=210,cy=168,r=150;
    let start=-Math.PI/2;
    data.forEach((row,index) => {
        const portion = Number(row.value)/total;
        const end = start+2*Math.PI*portion;
        const color = `hsl(${(index*137.5+212)%360} 65% 54%)`;
        const path = document.createElementNS(svgNS,'path');
        const polar = a => [cx+r*Math.cos(a),cy+r*Math.sin(a)];
        const a=polar(start),b=polar(end);
        const d=portion>=0.999999
            ? `M ${cx-r} ${cy} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0`
            : `M ${cx} ${cy} L ${a[0]} ${a[1]} A ${r} ${r} 0 ${portion>0.5?1:0} 1 ${b[0]} ${b[1]} Z`;
        path.setAttribute('d',d);path.setAttribute('fill',color);path.setAttribute('stroke','var(--bg-secondary)');path.setAttribute('stroke-width','2');
        const title=document.createElementNS(svgNS,'title'); title.textContent=`${row.label}: €${(row.value/100).toFixed(2)} (${(portion*100).toFixed(1)}%)`;path.appendChild(title);svg.appendChild(path);
        const mid=(start+end)/2,rad=portion<0.08 ? 122 : 92;
        const label=document.createElementNS(svgNS,'text');label.setAttribute('x',cx+rad*Math.cos(mid));label.setAttribute('y',cy+rad*Math.sin(mid));label.setAttribute('text-anchor','middle');label.setAttribute('dominant-baseline','middle');
        label.setAttribute('class','pie-label');
        const short=String(row.label).length>13?String(row.label).slice(0,12)+'…':String(row.label);
        const line=document.createElementNS(svgNS,'tspan');line.textContent=short;line.setAttribute('x',label.getAttribute('x'));
        label.appendChild(line);
        const pct=document.createElementNS(svgNS,'tspan');pct.textContent=`${(portion*100).toFixed(1)}%`;pct.setAttribute('x',label.getAttribute('x'));pct.setAttribute('dy','1.2em');label.appendChild(pct);
        // Extremely thin slices use hover titles instead of overlapping labels.
        if (portion>=0.045) svg.appendChild(label);
        start=end;
    });
    element.appendChild(svg);
}
const catPie=document.getElementById('category-pie');
if(catPie) {
    drawPie(catPie,JSON.parse(catPie.dataset.items));

}


// Monthly saldo (not cumulative) across the dashboard's selected year.
function drawSaldoChart(element, rows) {
    if (!element) return;
    element.replaceChildren();
    const values = rows.map(row => Number(row.saldo) / 100);
    if (values.length !== 12 || values.some(value => !Number.isFinite(value))) {
        element.textContent = 'Saldo information unavailable.';
        return;
    }
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 640 330');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Monthly saldo in euros: ' + rows.map((row, i) => `${row.month}: ${values[i].toFixed(2)}`).join(', '));
    const add = (tag, attrs, value) => {
        const node = document.createElementNS(ns, tag);
        Object.entries(attrs).forEach(([key, val]) => node.setAttribute(key, val));
        if (value !== undefined) node.textContent = value;
        svg.appendChild(node);
        return node;
    };
    const left = 64, right = 618, top = 26, bottom = 277;
    let min = Math.min(0, ...values), max = Math.max(0, ...values);
    const range = max - min || 1;
    const padding = range * 0.1;
    min -= padding; max += padding;
    const x = index => left + index * (right - left) / 11;
    const y = value => bottom - (value - min) / (max - min) * (bottom - top);
    const money = value => new Intl.NumberFormat(undefined, {style: 'currency', currency: 'EUR', maximumFractionDigits: 0}).format(value);
    for (let i = 0; i <= 4; i++) {
        const amount = min + (max - min) * i / 4;
        const yy = y(amount);
        add('line', {x1: left, y1: yy, x2: right, y2: yy, class: 'saldo-grid'});
        add('text', {x: left - 8, y: yy + 4, 'text-anchor': 'end', class: 'saldo-axis'}, money(amount));
    }
    add('line', {x1: left, y1: y(0), x2: right, y2: y(0), class: 'saldo-zero'});
    const points = values.map((value, i) => `${x(i)},${y(value)}`).join(' ');
    add('polyline', {points, class: 'saldo-line'});
    rows.forEach((row, i) => {
        add('text', {x: x(i), y: bottom + 21, 'text-anchor': 'middle', class: 'saldo-axis'}, row.month);
        const dot = add('circle', {cx: x(i), cy: y(values[i]), r: 5, class: 'saldo-point', tabindex: 0});
        const title = document.createElementNS(ns, 'title');
        title.textContent = `${row.month}: ${new Intl.NumberFormat(undefined, {style:'currency',currency:'EUR'}).format(values[i])}`;
        dot.appendChild(title);
    });
    element.appendChild(svg);
}
const yearlySaldoChart = document.getElementById('yearly-saldo-chart');
if (yearlySaldoChart) drawSaldoChart(yearlySaldoChart, JSON.parse(yearlySaldoChart.dataset.items));

    // Initial state

    updateTransactionFields();
    updateContractCategories();

});