
function abrirModal() {
    const modal = document.getElementById('modal');
    const overlay = document.getElementById('overlay');
    if (!modal || !overlay) return;

    modal.style.display = 'block';
    overlay.style.display = 'block';
}

function cerrarModal() {
    const modal = document.getElementById('modal');
    const overlay = document.getElementById('overlay');
    if (!modal || !overlay) return;

    modal.style.display = 'none';
    overlay.style.display = 'none';
}

function setFiltersExpanded(isExpanded) {
    const filterSection = document.getElementById('filter-section');
    if (!filterSection) return;

    filterSection.querySelectorAll('select').forEach(select => {
        select.hidden = !isExpanded;
    });

    document.getElementById('filterBtn').hidden = isExpanded;
    document.getElementById('closeBtn').hidden = !isExpanded;
    document.getElementById('resetBtn').hidden = !isExpanded;
}

function openFilters() {
    setFiltersExpanded(true);
}

function closeFilters() {
    setFiltersExpanded(false);
}

let jobs = [];

if (!window.supabaseClient) {
    window.supabaseClient = supabase.createClient(
        'https://gstmcqmzcqyncxrfhjdg.supabase.co',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdzdG1jcW16Y3F5bmN4cmZoamRnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA5MTI2OTIsImV4cCI6MjA4NjQ4ODY5Mn0.5zcucVCrZHJx1mn8bJ36Hu8KOd-Sr6RpiS6LvOla290'
    );
}

var supabase = window.supabaseClient;
let accountCreated = false;
let allow = false;
let clicks = parseInt(localStorage.getItem('clicks') || '0', 10);
let admin = false;

async function checkAccountCreated() {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error) {
        console.warn('No se pudo verificar la sesión:', error);
        accountCreated = false;
        return false;
    }

    accountCreated = !!user;
    return accountCreated;
}

async function allowed() {
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
        const { data: allowedData, error: allowedError } = await supabase
            .from('users')
            .select('autorizado')
            .eq('id', user.id)
            .maybeSingle();

        if (allowedError) {
            allow = false;
            return false;
        }

        allow = !!allowedData?.autorizado;
    } else {
        allow = false;
    }

    return allow;
}

async function checkAdmin() {
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
        const { data: adminData, error: adminError } = await supabase
            .from('users')
            .select('allowed')
            .eq('id', user.id)
            .maybeSingle();

        if (adminError) {
            admin = false;
            return false;
        }

        admin = !!adminData?.allowed;
    } else {
        admin = false;
    }

    return admin;
}

async function loadJobs() {
    const jobsContainer = document.getElementById('jobsList');
    const jobsContainerAdmin = document.getElementById('jobsList-admin');

    try {
        if (jobsContainer) {
            jobsContainer.innerHTML = '<div class="loading">Cargando trabajos disponibles...</div>';
        }

        if (jobsContainerAdmin) {
            jobsContainerAdmin.innerHTML = '<div class="loading">Cargando trabajos disponibles...</div>';
        }

        const { data: jobsData, error } = await supabase
            .from('jobs')
            .select('*')
            .eq('status', 'active')
            .eq('Revision')
            .order('created_at', { ascending: false });

        if (error) throw error;

        if (!jobsData || jobsData.length === 0) {
            if (jobsContainer) {
                jobsContainer.innerHTML = `
                    <div class="no-jobs">
                        <p>No hay trabajos disponibles en este momento.</p>
                        <p>Vuelve más tarde para ver nuevas oportunidades.</p>
                    </div>
                `;
            }
            return;
        }

        jobs = jobsData.map(job => ({
            id: job.id,
            company_name: job.company_name || 'Empresa',
            position: job.position || 'Quipu laboral',
            job_type: job.job_type || 'Sin tipo',
            phone: job.phone,
            description: job.description || '',
            salary: job.salary ?? null,
            location: job.location || 'No especificada',
            experience_needed: job.experience_needed || 'No requerida',
            created_at: job.created_at,
            vocation: job.vocation || 'No especificada',
            sectors: job.sectors || '',
            zones: job.zones || ''
        }));

        buildFilters();
        renderJobs();
    } catch (error) {
        console.error('Error al cargar trabajos:', error);
        if (jobsContainer) {
            jobsContainer.replaceChildren();

            const empty = document.createElement('div');
            empty.className = 'no-jobs';

            const title = document.createElement('p');
            title.textContent = 'Error al cargar los trabajos.';
            empty.appendChild(title);

            const copy = document.createElement('p');
            copy.textContent = 'Por favor, recarga la página o intenta más tarde.';
            empty.appendChild(copy);

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'button button-secondary';
            button.textContent = 'Reintentar';
            button.addEventListener('click', loadJobs);
            empty.appendChild(button);

            jobsContainer.appendChild(empty);
        }
    }
}

function fillSelect(select, values, defaultLabel) {
    if (!select) return;

    select.replaceChildren();

    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = defaultLabel;
    select.appendChild(defaultOption);

    values.sort().forEach(value => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        select.appendChild(option);
    });
}

function buildFilters() {
    const vocationFilter = document.getElementById('filterVocation');
    const zoneFilter = document.getElementById('filterZone');
    const typeFilter = document.getElementById('filterType');

    const vocations = [...new Set(jobs.map(job => job.vocation).filter(Boolean))];
    const zones = [...new Set(jobs.flatMap(job => String(job.location || '').split(', ').filter(Boolean)))];
    const types = [...new Set(jobs.map(job => job.job_type).filter(Boolean))];

    fillSelect(vocationFilter, vocations, 'Todos los puestos');
    fillSelect(zoneFilter, zones, 'Todas las zonas');
    fillSelect(typeFilter, types, 'Todos los tipos');
}

function createJobDetail(label, value) {
    if (!value) return null;

    const detail = document.createElement('span');
    detail.className = 'job-detail';
    detail.textContent = `${label}: ${value}`;
    return detail;
}

function createJobCard(job) {
    const card = document.createElement('article');
    card.className = 'job-card';

    const title = document.createElement('h3');
    title.className = 'job-title';
    title.textContent = job.position;
    card.appendChild(title);

    const company = document.createElement('div');
    company.className = 'job-company';
    company.textContent = job.company_name;
    card.appendChild(company);

    const details = document.createElement('div');
    details.className = 'job-details';

    [
        createJobDetail('Tipo', job.job_type),
        createJobDetail('Zona', job.location),
        createJobDetail('Experiencia', job.experience_needed),
        createJobDetail('Salario', job.salary ? `$${job.salary}` : null),
        createJobDetail('Publicado', job.created_at ? formatDate(job.created_at) : null),
        createJobDetail('Puesto', job.vocation),
        createJobDetail('Sector', job.sectors),
        createJobDetail('Área', job.zones)
    ].filter(Boolean).forEach(detail => details.appendChild(detail));

    card.appendChild(details);

    if (job.description) {
        const description = document.createElement('p');
        description.className = 'job-description';
        description.textContent = job.description.length > 200
            ? `${job.description.substring(0, 200)}...`
            : job.description;
        card.appendChild(description);
    }

    const footer = document.createElement('div');
    footer.className = 'job-footer';

    const status = document.createElement('span');
    status.className = 'job-status status-active';
    status.textContent = 'Activo';
    footer.appendChild(status);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button btn-apply';
    button.textContent = 'Postular por WhatsApp';
    button.addEventListener('click', () => contactViaWhatsApp(job.phone, job.vocation, job.company_name));
    footer.appendChild(button);

    card.appendChild(footer);
    return card;
}

function renderJobs() {
    const jobsContainer = document.getElementById('jobsList');
    if (!jobsContainer) return;

    const searchTerm = document.getElementById('searchJob')?.value.toLowerCase() || '';
    const selectedZone = document.getElementById('filterZone')?.value || '';
    const selectedType = document.getElementById('filterType')?.value || '';
    const selectedVocation = document.getElementById('filterVocation')?.value || '';

    const filteredJobs = jobs.filter(job => {
        const searchableText = [
            job.company_name,
            job.position,
            job.description,
            job.location,
            job.vocation
        ].join(' ').toLowerCase();

        if (searchTerm && !searchableText.includes(searchTerm)) return false;
        if (selectedVocation && !job.vocation.includes(selectedVocation)) return false;
        if (selectedZone && !job.location.includes(selectedZone)) return false;
        if (selectedType && job.job_type !== selectedType) return false;

        return true;
    });

    jobsContainer.replaceChildren();

    if (filteredJobs.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'no-jobs';

        const copy = document.createElement('p');
        copy.textContent = 'No se encontraron trabajos con los filtros seleccionados.';
        empty.appendChild(copy);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'button button-secondary';
        button.textContent = 'Limpiar filtros';
        button.addEventListener('click', resetFilters);
        empty.appendChild(button);

        jobsContainer.appendChild(empty);
        return;
    }

    filteredJobs.forEach(job => {
        jobsContainer.appendChild(createJobCard(job));
    });
}

function contactViaWhatsApp(phone, vocation, companyName) {
    if (!phone || phone === 'null') {
        alert('No hay número de teléfono disponible para este trabajo.');
        return;
    }

    if (!accountCreated && localStorage.getItem('blocked') === 'true') {
        abrirModal();
        return;
    }

    let cleanPhone = phone.replace(/[^0-9]/g, '');

    if (cleanPhone.length === 10 && cleanPhone.startsWith('09')) {
        cleanPhone = `593${cleanPhone.substring(1)}`;
    } else if (cleanPhone.length === 9) {
        cleanPhone = `593${cleanPhone}`;
    }

    localStorage.setItem('clicks', clicks);

    if (clicks >= 3 && !accountCreated) {
        localStorage.setItem('blocked', 'true');
        abrirModal();
    }

    if(accountCreated){
        // Cambia este bloque dentro de tu función contactViaWhatsApp en jobs.js
    clicks = 0;
    // Traemos los datos del usuario logueado (el postulante)
    supabase.auth.getUser().then(({ data: { user } }) => {
        const userId = user ? user.id : '';
        // Mandamos el ID en la URL del mensaje
        const message = `Hola, vi su quipu de ${vocation} en YAnkana y estoy interesado. ¿Sigue disponible?\nMi enlace de perfil es: ${window.location.origin}/profile.html?id=${userId}`;
        const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    });
    }else {
        clicks += 1;
        const message = `Hola, vi su quipu de ${vocation} en YAnkana y estoy interesado. ¿Sigue disponible?`;
        const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    }
}

function resetFilters() {
    const vocationFilter = document.getElementById('filterVocation');
    const zoneFilter = document.getElementById('filterZone');
    const typeFilter = document.getElementById('filterType');
    const searchInput = document.getElementById('searchJob');

    if (vocationFilter) vocationFilter.value = '';
    if (zoneFilter) zoneFilter.value = '';
    if (typeFilter) typeFilter.value = '';
    if (searchInput) searchInput.value = '';

    renderJobs();
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.max(0, now - date);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'hoy';
    if (diffDays === 1) return 'ayer';
    if (diffDays < 7) return `hace ${diffDays} días`;
    if (diffDays < 30) return `hace ${Math.floor(diffDays / 7)} semanas`;
    return `hace ${Math.floor(diffDays / 30)} meses`;
}

function configureHomeNav() {
    const loginBtn = document.getElementById('login_btn');
    const registerBtn = document.getElementById('register_btn');
    const perfilBtn = document.getElementById('perfilBtn');
    const allowBtn = document.getElementById('allowBtn');
    const adminBtn = document.getElementById('adminBtn');

    if (!loginBtn || !registerBtn || !perfilBtn || !allowBtn || !adminBtn) return;

    loginBtn.hidden = accountCreated;
    registerBtn.hidden = accountCreated;
    perfilBtn.hidden = !accountCreated;
    allowBtn.hidden = true;
    adminBtn.hidden = true && !admin;

    if (!accountCreated) return;

    allowed().then(isAllowed => {
        allowBtn.hidden = !isAllowed;
    });
}

document.addEventListener('DOMContentLoaded', async function() {
    await checkAccountCreated();

    if (window.location.href.includes('home')) {
        if (accountCreated) {
            localStorage.removeItem('blocked');
            localStorage.setItem('clicks', '0');
            clicks = 0;
        }

        if (localStorage.getItem('blocked') === 'true' && !accountCreated) {
            abrirModal();
        }

        configureHomeNav();
    }

    loadJobs();

    await checkAdmin();

    if (admin) {
        const adminBtn = document.getElementById('adminBtn');
        if (adminBtn) adminBtn.hidden = false;
    }

    const vocationFilter = document.getElementById('filterVocation');
    const zoneFilter = document.getElementById('filterZone');
    const typeFilter = document.getElementById('filterType');
    const searchInput = document.getElementById('searchJob');

    if (vocationFilter) vocationFilter.addEventListener('change', renderJobs);
    if (zoneFilter) zoneFilter.addEventListener('change', renderJobs);
    if (typeFilter) typeFilter.addEventListener('change', renderJobs);
    if (searchInput) searchInput.addEventListener('input', renderJobs);
});

window.resetFilters = resetFilters;
window.contactViaWhatsApp = contactViaWhatsApp;
window.loadJobs = loadJobs;
window.openFilters = openFilters;
window.closeFilters = closeFilters;
window.abrirModal = abrirModal;
window.cerrarModal = cerrarModal;
    