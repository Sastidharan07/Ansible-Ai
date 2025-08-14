const XLSX = require("xlsx")

// Generate comprehensive sample data for testing
function generateSampleData() {
  const sampleData = [
    {
      keyword: "playbook",
      reply: "how to create playbook",
      solution:
        "To create an Ansible playbook, create a YAML file with tasks. Example:\n---\n- name: My First Playbook\n  hosts: all\n  tasks:\n    - name: Ensure Apache is installed\n      yum:\n        name: httpd\n        state: present\n    - name: Start Apache service\n      service:\n        name: httpd\n        state: started\n        enabled: yes",
    },
    {
      keyword: "inventory",
      reply: "inventory file setup",
      solution:
        "Create an inventory file listing your hosts. Example:\n[webservers]\nweb1.example.com\nweb2.example.com\n\n[databases]\ndb1.example.com\n\n[all:vars]\nansible_user=admin\nansible_ssh_private_key_file=~/.ssh/id_rsa\n\nYou can also use INI or YAML format.",
    },
    {
      keyword: "variables",
      reply: "how to use variables",
      solution:
        "Use variables in Ansible with {{ variable_name }} syntax. Define them in:\n- vars section of playbook\n- separate vars files with vars_files\n- inventory files\n- command line with -e\n- group_vars/ and host_vars/ directories\n\nExample:\nvars:\n  package_name: httpd\n  service_name: httpd\n\ntasks:\n  - name: Install {{ package_name }}\n    yum:\n      name: {{ package_name }}\n      state: present",
    },
    {
      keyword: "handlers",
      reply: "what are handlers",
      solution:
        "Handlers are tasks that run only when notified by other tasks. They're typically used for service restarts:\n\nhandlers:\n  - name: restart apache\n    service:\n      name: httpd\n      state: restarted\n  - name: reload apache\n    service:\n      name: httpd\n      state: reloaded\n\nNotify with: notify: restart apache\n\nHandlers run at the end of the play and only once, even if notified multiple times.",
    },
    {
      keyword: "roles",
      reply: "ansible roles structure",
      solution:
        "Ansible roles organize playbooks into reusable components. Structure:\nroles/\n  common/\n    tasks/main.yml\n    handlers/main.yml\n    templates/\n    files/\n    vars/main.yml\n    defaults/main.yml\n    meta/main.yml\n\nUse roles in playbooks:\n- hosts: all\n  roles:\n    - common\n    - webserver\n\nCreate roles with: ansible-galaxy init role_name",
    },
    {
      keyword: "vault",
      reply: "encrypt sensitive data",
      solution:
        "Use Ansible Vault to encrypt sensitive data:\n- ansible-vault create secret.yml\n- ansible-vault edit secret.yml\n- ansible-vault encrypt existing_file.yml\n- ansible-vault decrypt file.yml\n- ansible-vault view file.yml\n\nRun playbook: ansible-playbook --ask-vault-pass playbook.yml\nOr use vault password file: ansible-playbook --vault-password-file ~/.vault_pass playbook.yml",
    },
    {
      keyword: "loops",
      reply: "iterate over items",
      solution:
        "Use loops to iterate over lists:\n\n- name: Install packages\n  yum:\n    name: {{ item }}\n    state: present\n  loop:\n    - httpd\n    - mysql\n    - php\n\nOr with dictionaries:\n- name: Create users\n  user:\n    name: {{ item.name }}\n    group: {{ item.group }}\n  loop:\n    - { name: 'alice', group: 'admin' }\n    - { name: 'bob', group: 'users' }\n\nOlder syntax: with_items (still supported)",
    },
    {
      keyword: "conditionals",
      reply: "conditional execution",
      solution:
        "Use 'when' for conditional task execution:\n\n- name: Install Apache on RedHat\n  yum:\n    name: httpd\n    state: present\n  when: ansible_os_family == 'RedHat'\n\n- name: Install Apache on Debian\n  apt:\n    name: apache2\n    state: present\n  when: ansible_os_family == 'Debian'\n\nCommon conditions:\n- ansible_os_family == 'RedHat'\n- ansible_distribution_version is version('8', '>=')\n- inventory_hostname in groups['webservers']",
    },
    {
      keyword: "templates",
      reply: "jinja2 templates",
      solution:
        "Use Jinja2 templates for dynamic configuration files:\n\n- name: Deploy config file\n  template:\n    src: httpd.conf.j2\n    dest: /etc/httpd/conf/httpd.conf\n    backup: yes\n  notify: restart apache\n\nTemplate example (httpd.conf.j2):\nServerName {{ ansible_fqdn }}\nListen {{ http_port | default(80) }}\n\n{% for host in groups['webservers'] %}\nServer {{ host }}\n{% endfor %}\n\nTemplates use {{ variables }} and {% logic %}",
    },
    {
      keyword: "error handling",
      reply: "handle task failures",
      solution:
        "Handle errors with:\n- ignore_errors: yes (continue on failure)\n- failed_when: condition (custom failure condition)\n- rescue/always blocks:\n\nblock:\n  - name: Risky task\n    command: /bin/false\nrescue:\n  - name: Recovery task\n    debug:\n      msg: 'Task failed, running recovery'\nalways:\n  - name: Cleanup task\n    debug:\n      msg: 'This always runs'\n\nOther options:\n- any_errors_fatal: true\n- max_fail_percentage: 30",
    },
    {
      keyword: "facts",
      reply: "gather system information",
      solution:
        "Ansible automatically gathers facts about target systems. Common facts:\n- ansible_hostname\n- ansible_os_family\n- ansible_distribution\n- ansible_memory_mb\n- ansible_processor_cores\n- ansible_default_ipv4.address\n\nDisable fact gathering:\n- hosts: all\n  gather_facts: no\n\nCustom facts:\n- name: Gather custom facts\n  setup:\n    filter: ansible_*\n\nUse facts in tasks:\n- debug:\n    msg: 'Host {{ ansible_hostname }} has {{ ansible_processor_cores }} cores'",
    },
    {
      keyword: "modules",
      reply: "ansible modules usage",
      solution:
        "Common Ansible modules:\n\nFile operations:\n- copy: Copy files to remote hosts\n- template: Process Jinja2 templates\n- file: Set file attributes\n- lineinfile: Modify single lines in files\n\nPackage management:\n- yum/dnf: RedHat package manager\n- apt: Debian package manager\n- package: Generic package manager\n\nService management:\n- service: Control services\n- systemd: Systemd service control\n\nSystem:\n- user: Manage users\n- group: Manage groups\n- cron: Manage cron jobs\n- mount: Manage filesystems",
    },
    {
      keyword: "debug",
      reply: "debugging playbooks",
      solution:
        "Debug Ansible playbooks:\n\n1. Use debug module:\n- debug:\n    msg: 'Variable value is {{ my_var }}'\n- debug:\n    var: ansible_facts\n\n2. Increase verbosity:\nansible-playbook -v playbook.yml  # verbose\nansible-playbook -vv playbook.yml # more verbose\nansible-playbook -vvv playbook.yml # debug\n\n3. Check mode (dry run):\nansible-playbook --check playbook.yml\n\n4. Step through tasks:\nansible-playbook --step playbook.yml\n\n5. Start at specific task:\nansible-playbook --start-at-task 'task name' playbook.yml",
    },
    {
      keyword: "tags",
      reply: "using tags in playbooks",
      solution:
        "Use tags to run specific parts of playbooks:\n\n- name: Install packages\n  yum:\n    name: httpd\n    state: present\n  tags:\n    - packages\n    - install\n\n- name: Configure service\n  template:\n    src: httpd.conf.j2\n    dest: /etc/httpd/conf/httpd.conf\n  tags:\n    - config\n    - configure\n\nRun specific tags:\nansible-playbook --tags 'packages,config' playbook.yml\n\nSkip tags:\nansible-playbook --skip-tags 'install' playbook.yml\n\nSpecial tags: always, never, tagged, untagged, all",
    },
    {
      keyword: "become",
      reply: "privilege escalation sudo",
      solution:
        "Use become for privilege escalation:\n\nPlaybook level:\n- hosts: all\n  become: yes\n  become_user: root\n  become_method: sudo\n\nTask level:\n- name: Install package\n  yum:\n    name: httpd\n    state: present\n  become: yes\n\nCommand line:\nansible-playbook --become --ask-become-pass playbook.yml\n\nConfiguration:\n[privilege_escalation]\nbecome=True\nbecome_method=sudo\nbecome_user=root\nbecome_ask_pass=False\n\nOther methods: su, pbrun, pfexec, doas, dzdo, ksu, runas",
    },
    {
      keyword: "best practices",
      reply: "ansible best practices recommendations",
      solution:
        "Ansible Best Practices:\n\n1. Directory Structure:\n- Use roles for reusable code\n- Organize by environment (dev/staging/prod)\n- Keep inventory files separate\n\n2. Playbook Design:\n- Use descriptive task names\n- Keep playbooks simple and focused\n- Use handlers for service restarts\n- Always use state parameters\n\n3. Variables:\n- Use group_vars and host_vars\n- Encrypt sensitive data with vault\n- Use defaults in roles\n- Avoid hardcoding values\n\n4. Security:\n- Use SSH keys, not passwords\n- Limit sudo access\n- Encrypt sensitive variables\n- Use connection plugins\n\n5. Testing:\n- Use --check mode for dry runs\n- Test in staging first\n- Use molecule for role testing",
    },
    {
      keyword: "configuration",
      reply: "ansible configuration file",
      solution:
        "Ansible configuration file (ansible.cfg) controls behavior:\n\n[defaults]\ninventory = ./inventory\nhost_key_checking = False\nretry_files_enabled = False\nroles_path = ./roles\nlog_path = ./ansible.log\n\n[ssh_connection]\nssh_args = -o ControlMaster=auto -o ControlPersist=60s\npipelining = True\n\nPriority order:\n1. ANSIBLE_CONFIG environment variable\n2. ansible.cfg in current directory\n3. ~/.ansible.cfg\n4. /etc/ansible/ansible.cfg\n\nCommon settings:\n- timeout = 30\n- forks = 5\n- gathering = smart\n- fact_caching = memory",
    },
    {
      keyword: "galaxy",
      reply: "ansible galaxy roles",
      solution:
        "Ansible Galaxy is a repository for sharing roles:\n\nInstall roles:\nansible-galaxy install geerlingguy.apache\nansible-galaxy install -r requirements.yml\n\nCreate role:\nansible-galaxy init my_role\n\nSearch roles:\nansible-galaxy search apache\n\nList installed:\nansible-galaxy list\n\nRequirements file (requirements.yml):\n- name: geerlingguy.apache\n  version: 3.2.0\n- src: https://github.com/user/role.git\n  name: custom_role\n\nInstall from requirements:\nansible-galaxy install -r requirements.yml",
    },
    {
      keyword: "performance",
      reply: "optimize ansible performance",
      solution:
        "Optimize Ansible performance:\n\n1. SSH Optimization:\n- Use SSH multiplexing (ControlMaster)\n- Enable pipelining\n- Disable host key checking for trusted networks\n\n2. Parallelism:\n- Increase forks (default 5)\n- Use strategy: free for independent tasks\n- Use async for long-running tasks\n\n3. Facts:\n- Disable fact gathering when not needed\n- Use fact caching\n- Filter facts: gather_subset: '!all,network'\n\n4. Configuration:\nforks = 20\nhost_key_checking = False\npipelining = True\ngathering = smart\nfact_caching = memory\nfact_caching_timeout = 86400",
    },
  ]

  return sampleData
}

function createSampleXLSX(filename = "ansiblequery.xlsx") {
  const data = generateSampleData()

  // Create workbook and worksheet
  const wb = XLSX.utils.book_new()

  // Convert data to worksheet format
  const wsData = [
    ["Keyword", "Reply", "Solution"], // Header row
    ...data.map((item) => [item.keyword, item.reply, item.solution]),
  ]

  const ws = XLSX.utils.aoa_to_sheet(wsData)

  // Set column widths
  ws["!cols"] = [
    { wch: 20 }, // Keyword column
    { wch: 30 }, // Reply column
    { wch: 80 }, // Solution column
  ]

  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(wb, ws, "Ansible Knowledge Base")

  // Write file
  XLSX.writeFile(wb, filename)
  console.log(`✅ Sample XLSX file created: ${filename}`)
  console.log(`📊 Generated ${data.length} sample entries`)

  return filename
}

module.exports = {
  generateSampleData,
  createSampleXLSX,
}
