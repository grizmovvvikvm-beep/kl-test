// js/diagnostics.js - Diagnostic tools

const Diagnostics = {
    currentTool: null,

    init() {
        this.setupEventListeners();
    },

    setupEventListeners() {
        // Diagnostic cards
        $all('.diagnostic-card').forEach(card => {
            card.addEventListener('click', () => {
                const tool = card.dataset.subsection;
                this.openTool(tool);
            });
        });

        // Diagnostic modal buttons
        const execBtn = document.getElementById('diagnostic-exec-btn');
        const closeBtn = document.getElementById('diagnostic-close-btn');
        
        if (execBtn) execBtn.addEventListener('click', () => this.executeTool());
        if (closeBtn) closeBtn.addEventListener('click', () => this.closeTool());
    },

    openTool(tool) {
        this.currentTool = tool;
        const modal = $('#diagnosticOverlay');
        const title = $('#diagnostic-title');
        const inputArea = $('#diagnostic-input-area');
        const output = $('#diagnostic-output');

        if (!modal || !title || !inputArea || !output) return;

        // Set tool-specific configuration
        const tools = {
            'diag-ping': {
                title: 'Ping Diagnostic',
                input: '<div class="form-row"><label>Target Host:</label><input type="text" id="ping-host" value="8.8.8.8" placeholder="IP or hostname"></div>'
            },
            'diag-traceroute': {
                title: 'Trace Route',
                input: '<div class="form-row"><label>Target Host:</label><input type="text" id="traceroute-host" value="8.8.8.8" placeholder="IP or hostname"></div>'
            },
            'diag-dns': {
                title: 'DNS Lookup',
                input: '<div class="form-row"><label>Domain:</label><input type="text" id="dns-domain" value="google.com" placeholder="Domain name"></div>'
            },
            'diag-port-probe': {
                title: 'Port Probe',
                input: '<div class="form-row"><label>Host:</label><input type="text" id="probe-host" value="localhost" placeholder="IP or hostname"></div><div class="form-row"><label>Ports:</label><input type="text" id="probe-ports" value="80,443,22" placeholder="Ports (comma separated)"></div>'
            },
            'diag-arp': { title: 'ARP Table', input: '' },
            'diag-ndp': { title: 'NDP Table', input: '' },
            'diag-netstat': { title: 'Netstat', input: '' },
            'diag-pcap': { 
                title: 'Packet Capture',
                input: '<div class="form-row"><label>Interface:</label><select id="pcap-interface"><option value="any">Any</option><option value="eth0">eth0</option><option value="eth1">eth1</option></select></div><div class="form-row"><label>Count:</label><input type="number" id="pcap-count" value="10" placeholder="Packet count"></div>'
            }
        };

        const toolConfig = tools[tool] || { title: 'Diagnostic Tool', input: '' };
        
        title.textContent = toolConfig.title;
        inputArea.innerHTML = toolConfig.input;
        output.textContent = 'Click "Run" to execute diagnostic...';

        modal.style.display = 'flex';
    },

    async executeTool() {
        const output = $('#diagnostic-output');
        if (!output) return;

        output.textContent = 'Running diagnostic...';

        try {
            let result;
            switch(this.currentTool) {
                case 'diag-ping':
                    result = await this.runPing();
                    break;
                case 'diag-traceroute':
                    result = await this.runTraceroute();
                    break;
                case 'diag-dns':
                    result = await this.runDnsLookup();
                    break;
                case 'diag-port-probe':
                    result = await this.runPortProbe();
                    break;
                case 'diag-arp':
                    result = await this.runArpTable();
                    break;
                case 'diag-ndp':
                    result = await this.runNdpTable();
                    break;
                case 'diag-netstat':
                    result = await this.runNetstat();
                    break;
                case 'diag-pcap':
                    result = await this.runPacketCapture();
                    break;
                default:
                    result = 'Tool not implemented';
            }
            
            output.textContent = result;
        } catch (error) {
            output.textContent = `Error: ${error.message}`;
        }
    },

    closeTool() {
        $('#diagnosticOverlay').style.display = 'none';
        this.currentTool = null;
    },

    // Diagnostic implementations (mock for now)
    async runPing() {
        const host = $('#ping-host')?.value || '8.8.8.8';
        // Mock implementation
        return `PING ${host} (8.8.8.8): 56 data bytes
64 bytes from 8.8.8.8: icmp_seq=0 ttl=117 time=15.632 ms
64 bytes from 8.8.8.8: icmp_seq=1 ttl=117 time=15.728 ms
64 bytes from 8.8.8.8: icmp_seq=2 ttl=117 time=16.112 ms

--- ${host} ping statistics ---
3 packets transmitted, 3 packets received, 0.0% packet loss
round-trip min/avg/max/stddev = 15.632/15.824/16.112/0.216 ms`;
    },

    async runTraceroute() {
        const host = $('#traceroute-host')?.value || '8.8.8.8';
        return `traceroute to ${host} (8.8.8.8), 30 hops max, 60 byte packets
 1  gateway (192.168.1.1)  1.234 ms  1.543 ms  1.678 ms
 2  10.0.0.1 (10.0.0.1)  5.432 ms  5.678 ms  5.891 ms
 3  172.16.0.1 (172.16.0.1)  10.123 ms  10.456 ms  10.789 ms
 ...`;
    },

    async runDnsLookup() {
        const domain = $('#dns-domain')?.value || 'google.com';
        return `Server:		8.8.8.8
Address:	8.8.8.8#53

Non-authoritative answer:
Name:	${domain}
Address: 172.217.16.206
Name:	${domain}
Address: 2a00:1450:4001:821::200e`;
    },

    async runPortProbe() {
        const host = $('#probe-host')?.value || 'localhost';
        const ports = $('#probe-ports')?.value || '80,443,22';
        return `Port scan report for ${host}
PORT    STATE   SERVICE
22/tcp  open    ssh
80/tcp  open    http
443/tcp open    https`;
    },

    async runArpTable() {
        return `Address                  HWtype  HWaddress           Flags Mask            Iface
gateway                  ether   00:11:22:33:44:55   C                     eth0
192.168.1.100            ether   aa:bb:cc:dd:ee:ff   C                     eth0`;
    },

    async runNdpTable() {
        return `Neighbor                           Linklayer Address  Netif Expires    St Flags
fe80::211:22ff:fe33:4455%eth0      00:11:22:33:44:55  eth0 23h59m58s  S R`;
    },

    async runNetstat() {
        return `Active Internet connections (servers and established)
Proto Recv-Q Send-Q Local Address           Foreign Address         State
tcp        0      0 0.0.0.0:22              0.0.0.0:*               LISTEN
tcp        0      0 0.0.0.0:443             0.0.0.0:*               LISTEN
tcp6       0      0 :::80                   :::*                    LISTEN`;
    },

    async runPacketCapture() {
        const interface = $('#pcap-interface')?.value || 'any';
        const count = $('#pcap-count')?.value || 10;
        return `Capturing on ${interface}
1 0.000000 192.168.1.100 → 8.8.8.8     TCP 74 54321 → 80 [SYN] Seq=0 Win=64240
2 0.000123 8.8.8.8 → 192.168.1.100     TCP 74 80 → 54321 [SYN, ACK] Seq=0 Ack=1
...
${count} packets captured`;
    }
};

window.Diagnostics = Diagnostics;