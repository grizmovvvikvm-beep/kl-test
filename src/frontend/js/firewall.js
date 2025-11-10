// js/firewall.js - Unified firewall management

const Firewall = {
    currentScope: 'WAN',
    currentOVPNInstance: '',
    aliases: [],
    rules: [],

    init() {
        this.setupEventListeners();
        this.loadInitialData();
    },

    setupEventListeners() {
        // Add alias button
        const addAliasBtn = document.getElementById('add-alias-btn');
        if (addAliasBtn) {
            addAliasBtn.addEventListener('click', () => this.openAliasForm());
        }

        // Add rule buttons
        const addWanRuleBtn = document.getElementById('add-wan-rule-btn');
        if (addWanRuleBtn) {
            addWanRuleBtn.addEventListener('click', () => this.openRuleForm());
        }

        const addOvpnRuleBtn = document.getElementById('add-ovpn-rule-btn');
        if (addOvpnRuleBtn) {
            addOvpnRuleBtn.addEventListener('click', () => {
                this.currentScope = 'OVPN';
                this.openRuleForm();
            });
        }

        // Scope selection
        const scopeSelect = document.getElementById('rulesScope');
        const ovpnSelect = document.getElementById('ovpnInstanceSelect');
        
        if (scopeSelect) {
            scopeSelect.value = this.currentScope;
            scopeSelect.addEventListener('change', () => {
                this.currentScope = scopeSelect.value;
                if (this.currentScope === 'OVPN') {
                    if (ovpnSelect) ovpnSelect.disabled = false;
                } else {
                    if (ovpnSelect) {
                        ovpnSelect.disabled = true;
                        ovpnSelect.value = '';
                        this.currentOVPNInstance = '';
                    }
                }
                this.loadRules();
            });
        }

        if (ovpnSelect) {
            ovpnSelect.addEventListener('change', () => {
                this.currentOVPNInstance = ovpnSelect.value || '';
                this.loadRules();
            });
        }
    },

    async loadInitialData() {
        await Promise.all([this.loadAliases(), this.loadRules()]);
    },

    async loadSection(section) {
        switch(section) {
            case 'aliases':
                await this.loadAliases();
                break;
            case 'wan-rules':
                this.currentScope = 'WAN';
                await this.loadRules();
                break;
            case 'ovpn-rules':
                this.currentScope = 'OVPN';
                await this.loadRules();
                break;
        }
    },

    // Aliases management
    async fetchAliases() {
        try {
            const data = await window.Core.API.get('/api/firewall/aliases');
            this.aliases = data;
            return data;
        } catch (error) {
            console.error('Failed to fetch aliases:', error);
            return [];
        }
    },

    async fetchRules() {
        try {
            const data = await window.Core.API.get('/api/firewall/rules');
            this.rules = data;
            return data;
        } catch (error) {
            console.error('Failed to fetch rules:', error);
            return [];
        }
    },

    async loadAliases() {
        const list = await this.fetchAliases();
        this.renderAliases(list);
    },

    async loadRules() {
        const list = await this.fetchRules();
        this.renderRules(list);
    },

    renderAliases(list) {
        const tbody = document.querySelector('#aliases-table-body');
        if (!tbody) return;

        tbody.innerHTML = '';
        
        if (list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="small" style="text-align:center;padding:20px">No aliases found</td></tr>';
            return;
        }

        list.forEach(alias => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${window.Core.escapeHtml(alias.name)}</td>
                <td>${window.Core.escapeHtml(alias.type)}</td>
                <td>${window.Core.escapeHtml(alias.content || alias.hosts || '')}</td>
                <td>${window.Core.escapeHtml(alias.description || '')}</td>
                <td>
                    <span class="status-badge ${alias.enabled ? 'status-enabled' : 'status-disabled'}">
                        ${alias.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                </td>
                <td class="actions">
                    <button class="btn" onclick="Firewall.editAlias(${alias.id})">Edit</button>
                    <button class="btn btn-danger" onclick="Firewall.deleteAlias(${alias.id})">Delete</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    },

    renderRules(list) {
        const filtered = list.filter(rule => {
            if (this.currentScope === 'WAN') return !rule.vpn_instance_id;
            if (this.currentScope === 'OVPN' && !this.currentOVPNInstance) return rule.vpn_instance_id !== null;
            if (this.currentScope === 'OVPN' && this.currentOVPNInstance) return rule.vpn_instance_name === this.currentOVPNInstance;
            return true;
        });

        let tbody;
        if (this.currentScope === 'WAN') {
            tbody = document.querySelector('#wan-rules-table-body');
        } else {
            tbody = document.querySelector('#ovpn-rules-table-body');
        }

        if (!tbody) return;

        tbody.innerHTML = '';

        if (filtered.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="small" style="text-align:center;padding:20px">No rules found</td></tr>';
            return;
        }

        filtered.forEach(rule => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="rule-priority">${rule.priority || 100}</td>
                <td>${window.Core.escapeHtml(rule.protocol || 'any')}</td>
                <td>${window.Core.escapeHtml(rule.source || 'any')}</td>
                <td>${window.Core.escapeHtml(rule.destination || 'any')}</td>
                <td>${window.Core.escapeHtml(this.formatPorts(rule))}</td>
                <td>
                    <span class="${rule.action === 'allow' || rule.action === 'Pass' ? 'status-active' : 'status-expired'}">
                        ${window.Core.capitalize(rule.action || 'allow')}
                    </span>
                </td>
                <td>
                    <span class="status-badge ${rule.enabled ? 'status-enabled' : 'status-disabled'}">
                        ${rule.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                </td>
                <td class="actions">
                    <button class="btn" onclick="Firewall.editRule(${rule.id})">Edit</button>
                    <button class="btn btn-danger" onclick="Firewall.deleteRule(${rule.id})">Delete</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    },

    formatPorts(rule) {
        if (rule.port_from && rule.port_to) {
            return `${rule.port_from}-${rule.port_to}`;
        } else if (rule.port) {
            return rule.port;
        }
        return 'any';
    },

    // Alias form management
    openAliasForm(alias = null) {
        const overlay = document.createElement('div');
        overlay.className = 'overlay';
        overlay.style.display = 'flex';
        
        const card = document.createElement('div');
        card.className = 'modal';
        card.innerHTML = `
            <h3>${alias ? 'Edit Alias' : 'New Alias'}</h3>
            <div class="form-row">
                <label>Name</label>
                <input type="text" id="fa_name" value="${alias ? window.Core.escapeHtml(alias.name) : ''}" placeholder="LAN_NETWORK">
            </div>
            <div class="form-row">
                <label>Type</label>
                <select id="fa_type">
                    <option value="host" ${alias?.type === 'host' ? 'selected' : ''}>Host</option>
                    <option value="network" ${alias?.type === 'network' ? 'selected' : ''}>Network</option>
                    <option value="port" ${alias?.type === 'port' ? 'selected' : ''}>Port</option>
                    <option value="url" ${alias?.type === 'url' ? 'selected' : ''}>URL</option>
                </select>
            </div>
            <div class="form-row">
                <label>Content</label>
                <input type="text" id="fa_content" value="${alias ? window.Core.escapeHtml(alias.content || alias.hosts || '') : ''}" placeholder="192.168.1.0/24 or 80,443">
            </div>
            <div class="form-row">
                <label>Description</label>
                <input type="text" id="fa_description" value="${alias ? window.Core.escapeHtml(alias.description || '') : ''}" placeholder="Local network">
            </div>
            <div class="form-row">
                <label>Enabled</label>
                <input type="checkbox" id="fa_enabled" ${alias?.enabled !== false ? 'checked' : ''}>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">
                <button class="btn" id="fa_cancel">Cancel</button>
                <button class="btn btn-primary" id="fa_save">${alias ? 'Save' : 'Create'}</button>
            </div>
        `;

        overlay.appendChild(card);
        document.body.appendChild(overlay);

        // Event listeners for the form
        document.getElementById('fa_cancel').addEventListener('click', () => overlay.remove());
        document.getElementById('fa_save').addEventListener('click', async () => {
            await this.saveAlias(alias, overlay);
        });

        // Close on overlay click
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.remove();
        });
    },

    async saveAlias(alias, overlay) {
        const payload = {
            name: document.getElementById('fa_name').value.trim(),
            type: document.getElementById('fa_type').value,
            content: document.getElementById('fa_content').value.trim(),
            description: document.getElementById('fa_description').value.trim(),
            enabled: document.getElementById('fa_enabled').checked
        };

        if (!payload.name) {
            alert('Name is required');
            return;
        }

        try {
            if (alias?.id) {
                await window.Core.API.put(`/api/firewall/aliases/${alias.id}`, payload);
            } else {
                await window.Core.API.post('/api/firewall/aliases', payload);
            }
            
            overlay.remove();
            await this.loadAliases();
        } catch (error) {
            alert('Failed to save alias: ' + error.message);
        }
    },

    // Rule form management
    openRuleForm(rule = null) {
        const overlay = document.createElement('div');
        overlay.className = 'overlay';
        overlay.style.display = 'flex';
        
        const card = document.createElement('div');
        card.className = 'modal';
        card.innerHTML = `
            <h3>${rule ? 'Edit Rule' : 'New Rule'} (${this.currentScope})</h3>
            <div class="form-row">
                <label>Protocol</label>
                <select id="fr_protocol">
                    <option value="tcp" ${rule?.protocol === 'tcp' ? 'selected' : ''}>TCP</option>
                    <option value="udp" ${rule?.protocol === 'udp' ? 'selected' : ''}>UDP</option>
                    <option value="icmp" ${rule?.protocol === 'icmp' ? 'selected' : ''}>ICMP</option>
                    <option value="any" ${!rule?.protocol || rule.protocol === 'any' ? 'selected' : ''}>Any</option>
                </select>
            </div>
            <div class="form-row">
                <label>Source</label>
                <input type="text" id="fr_source" value="${rule ? window.Core.escapeHtml(rule.source || '') : ''}" placeholder="any or 192.168.1.0/24">
            </div>
            <div class="form-row">
                <label>Destination</label>
                <input type="text" id="fr_destination" value="${rule ? window.Core.escapeHtml(rule.destination || '') : ''}" placeholder="any or 10.0.0.1">
            </div>
            <div class="form-row">
                <label>Port/Range</label>
                <input type="text" id="fr_port" value="${this.formatPortInput(rule)}" placeholder="80,443 or 1000:2000">
            </div>
            <div class="form-row">
                <label>Action</label>
                <select id="fr_action">
                    <option value="allow" ${rule?.action === 'allow' || rule?.action === 'Pass' ? 'selected' : ''}>Allow</option>
                    <option value="deny" ${rule?.action === 'deny' || rule?.action === 'Block' ? 'selected' : ''}>Deny</option>
                    <option value="reject" ${rule?.action === 'reject' ? 'selected' : ''}>Reject</option>
                </select>
            </div>
            <div class="form-row">
                <label>Priority</label>
                <input type="number" id="fr_priority" value="${rule?.priority || 100}" min="1" max="1000">
            </div>
            <div class="form-row">
                <label>Description</label>
                <input type="text" id="fr_description" value="${rule ? window.Core.escapeHtml(rule.description || '') : ''}" placeholder="Allow web traffic">
            </div>
            <div class="form-row">
                <label>Enabled</label>
                <input type="checkbox" id="fr_enabled" ${rule?.enabled !== false ? 'checked' : ''}>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">
                <button class="btn" id="fr_cancel">Cancel</button>
                <button class="btn btn-primary" id="fr_save">${rule ? 'Save' : 'Create'}</button>
            </div>
        `;

        overlay.appendChild(card);
        document.body.appendChild(overlay);

        document.getElementById('fr_cancel').addEventListener('click', () => overlay.remove());
        document.getElementById('fr_save').addEventListener('click', async () => {
            await this.saveRule(rule, overlay);
        });

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.remove();
        });
    },

    formatPortInput(rule) {
        if (rule?.port_from && rule.port_to) {
            return `${rule.port_from}:${rule.port_to}`;
        } else if (rule?.port) {
            return rule.port;
        }
        return '';
    },

    async saveRule(rule, overlay) {
        const portValue = document.getElementById('fr_port').value.trim();
        let port_from = '', port_to = '';

        if (portValue.includes(':')) {
            [port_from, port_to] = portValue.split(':');
        } else if (portValue) {
            port_from = portValue;
        }

        const payload = {
            name: document.getElementById('fr_description').value.trim() || 'rule',
            protocol: document.getElementById('fr_protocol').value,
            source: document.getElementById('fr_source').value.trim() || 'any',
            destination: document.getElementById('fr_destination').value.trim() || 'any',
            port_from: port_from.trim(),
            port_to: port_to.trim(),
            action: document.getElementById('fr_action').value,
            priority: parseInt(document.getElementById('fr_priority').value) || 100,
            description: document.getElementById('fr_description').value.trim(),
            enabled: document.getElementById('fr_enabled').checked,
            vpn_instance_id: this.currentScope === 'OVPN' ? this.currentOVPNInstance : null
        };

        try {
            if (rule?.id) {
                await window.Core.API.put(`/api/firewall/rules/${rule.id}`, payload);
            } else {
                await window.Core.API.post('/api/firewall/rules', payload);
            }
            
            overlay.remove();
            await this.loadRules();
        } catch (error) {
            alert('Failed to save rule: ' + error.message);
        }
    },

    // CRUD operations
    async editAlias(id) {
        const alias = this.aliases.find(a => a.id === id);
        if (alias) {
            this.openAliasForm(alias);
        }
    },

    async deleteAlias(id) {
        if (!confirm('Are you sure you want to delete this alias?')) return;
        
        try {
            await window.Core.API.delete(`/api/firewall/aliases/${id}`);
            await this.loadAliases();
        } catch (error) {
            alert('Failed to delete alias: ' + error.message);
        }
    },

    async editRule(id) {
        const rule = this.rules.find(r => r.id === id);
        if (rule) {
            this.openRuleForm(rule);
        }
    },

    async deleteRule(id) {
        if (!confirm('Are you sure you want to delete this rule?')) return;
        
        try {
            await window.Core.API.delete(`/api/firewall/rules/${id}`);
            await this.loadRules();
        } catch (error) {
            alert('Failed to delete rule: ' + error.message);
        }
    }
};

window.Firewall = Firewall;