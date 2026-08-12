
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

function abrirModalWarn() {
    const modalWarn = document.getElementById('modalWarn');
    if (!modalWarn) return;

    modalWarn.style.display = 'block';
}

function cerrarModalWarn() {
    const modalWarn = document.getElementById('modalWarn');
    if (!modalWarn) return;

    modalWarn.style.display = 'none';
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

function Report(){
    report = document.createElement('footer');     
    report.innerHTML = `
    <div class="report-modal">
        <h2>Reportar Quipu</h2>
        <p>Si consideras que algun quipu es inapropiado o viola nuestras políticas, por favor envíanos un mensaje a través de WhatsApp.</p>
        <button onclick="window.open('https://wa.me/593958695424?text=Hola, quiero reportar un quipu:', '_blank')">Reportar</button>
    </div>
`;
report.style.display = 'block';
    report.style.bottom = '20px';
    report.style.right = '20px';
    report.style.padding = '15px';
    report.style.borderRadius = '8px';
    document.body.appendChild(report);
}

Report();

let jobs = [];
let jobsAdmin = [];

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

abrirModalWarn();   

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
            jobsContainerAdmin.innerHTML = '<div class="loading">Cargando trabajos pendientes...</div>';
        }

        // 1. Obtener sesión del usuario actual
        const { data: { user } } = await supabase.auth.getUser();
        const currentUserId = user ? user.id : null;

        // 2. Consulta para HOME: Aprobados GLOBALES + En Revisión PROPIOS (Publicación Fantasma)
        let queryPublic = supabase
            .from('jobs')
            .select('*')
            .eq('status', 'active')
            .order('created_at', { ascending: false });

        if (currentUserId) {
            queryPublic = queryPublic.or(`revision.eq.Aprobado,and(revision.eq.Revision,user_id.eq.${currentUserId})`);
        } else {
            queryPublic = queryPublic.eq('revision', 'Aprobado');
        }

        const { data: jobsData, error } = await queryPublic;
        if (error) throw error;

        // 3. Consulta para ADMIN: ÚNICAMENTE los que están en 'Revision' (Excluye Aprobados y Rechazados)
        let jobsDataAdmin = [];
        if (jobsContainerAdmin && admin) {
            const { data: adminData, error: errorAdmin } = await supabase
                .from('jobs')
                .select('*')
                .eq('revision', 'Revision') // 👈 Filtra solo pendientes
                .order('created_at', { ascending: false });

            if (!errorAdmin && adminData) {
                jobsDataAdmin = adminData;
            }
        }

        // 4. Mapeo de datos para el feed general
        jobs = (jobsData || []).map(job => ({
            id: job.id,
            user_id: job.user_id,
            company_name: job.company_name || 'Empresa',
            position: job.position || 'Quipu laboral',
            job_type: job.job_type || 'Sin tipo',
            phone: job.phone,
            description: job.description || '',
            salary: job.salary === null || job.salary === undefined || job.salary === '' || job.salary === '0' ? 'No especificado' : `$${job.salary}`,
            location: job.location || 'No especificada',
            experience_needed: job.experience_needed || 'No requerida',
            created_at: job.created_at,
            vocation: job.vocation || 'No especificada',
            sectors: job.sectors || '',
            zones: job.zones || '',
            revision: job.revision
        }));

        // 5. Mapeo de datos para el panel de admin
        jobsAdmin = jobsDataAdmin.map(job => ({
            id: job.id,
            user_id: job.user_id,
            company_name: job.company_name || 'Empresa',
            position: job.position || 'Quipu laboral',
            job_type: job.job_type || 'Sin tipo',
            phone: job.phone,
            description: job.description || '',
            salary: job.salary === null || job.salary === undefined || job.salary === '' || job.salary === '0' ? 'No especificado' : `$${job.salary}`,
            location: job.location || 'No especificada',
            experience_needed: job.experience_needed || 'No requerida',
            created_at: job.created_at,
            vocation: job.vocation || 'No especificada',
            sectors: job.sectors || '',
            zones: job.zones || '',
            revision: job.revision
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
        createJobDetail('Salario', job.salary ? `$${job.salary}` : 'No especificado'),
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

    // 🔍 EVALUACIÓN ESTRICTA DEL ESTADO DE REVISIÓN
    if (job.revision === 'Revision') {
        const jobsContainerAdmin = document.getElementById('jobsList-admin');

        if (jobsContainerAdmin) {
            // Modo Admin: Muestra botones para aprobar o rechazar
            const aproveRevision = document.createElement('button');
            aproveRevision.className = 'job-status status-revision';
            aproveRevision.textContent = 'Aprobar';
            aproveRevision.addEventListener('click', () => aproveJob(job.id));
            footer.appendChild(aproveRevision);

            const rejectRevision = document.createElement('button');
            rejectRevision.className = 'job-status status-revision';
            rejectRevision.textContent = 'Rechazar';
            rejectRevision.addEventListener('click', () => rejectJob(job.id));
            footer.appendChild(rejectRevision);
        } else {
            // Modo Publicación Fantasma (Home): Muestra una etiqueta de espera al creador
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'button btn-apply';
            button.textContent = 'Postular por WhatsApp';
            button.addEventListener('click', () => contactViaWhatsApp(job.phone, job.vocation, job.company_name));
            footer.appendChild(button);
        }
    } else if (job.revision === 'Aprobado') {
        // Modo Público Normal: Muestra el botón de contacto
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'button btn-apply';
        button.textContent = 'Postular por WhatsApp';
        button.addEventListener('click', () => contactViaWhatsApp(job.phone, job.vocation, job.company_name));
        footer.appendChild(button);
    }

    card.appendChild(footer);
    return card;
}

async function aproveJob(jobId) {
    if (!admin && !(await checkAdmin())) {
        window.location.href = 'home.html';
        return;
    }

    supabase
        .from('jobs')
        .update({ revision: 'Aprobado' })
        .eq('id', jobId)
        .then(() => {
            loadJobs();
        })
        .catch(error => {
            console.error('Error al aprobar el trabajo:', error);
        });
}

async function rejectJob(jobId) {
    if (!admin && !(await checkAdmin())) {
        window.location.href = 'home.html';
        return;
    }

    supabase
        .from('jobs')
        .delete()
        .eq('id', jobId)
        .then(() => {
            loadJobs();
        })
        .catch(error => {
            console.error('Error al rechazar el trabajo:', error);
        });
}

function renderJobs() {
    const jobsContainer = document.getElementById('jobsList');
    const jobsContainerAdmin = document.getElementById('jobsList-admin');
    if (!jobsContainer && !jobsContainerAdmin) return;

    const searchTerm = document.getElementById('searchJob')?.value.toLowerCase() || '';
    const selectedZone = document.getElementById('filterZone')?.value || '';
    const selectedType = document.getElementById('filterType')?.value || '';
    const selectedVocation = document.getElementById('filterVocation')?.value || '';

    // Filtro para el Feed Público (home.html)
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

    // Limpiamos los contenedores antes de rellenarlos
    if (jobsContainer) jobsContainer.replaceChildren();
    if (jobsContainerAdmin) jobsContainerAdmin.replaceChildren();

    // 1. RENDERIZAR EN HOME.HTML
    if (jobsContainer) {
        if (filteredJobs.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'no-jobs';
            empty.innerHTML = `
                <p>No se encontraron trabajos con los filtros seleccionados.</p>
                <button type="button" class="button button-secondary" onclick="resetFilters()">Limpiar filtros</button>
            `;
            jobsContainer.appendChild(empty);
        } else {
            filteredJobs.forEach(job => {
                jobsContainer.appendChild(createJobCard(job));
            });
        }
    }

    // 2. RENDERIZAR EN ADMIN.HTML (Solo Quipus pendientes)
    if (jobsContainerAdmin) {
        if (jobsAdmin.length === 0) {
            const emptyAdmin = document.createElement('div');
            emptyAdmin.className = 'no-jobs';
            emptyAdmin.innerHTML = '<p>No hay trabajos pendientes de revisión en este momento.</p>';
            jobsContainerAdmin.appendChild(emptyAdmin);
        } else {
            jobsAdmin.forEach(job => {
                jobsContainerAdmin.appendChild(createJobCard(job));
            });
        }
    }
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
        localStorage.setItem('clicks', clicks);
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
    await checkAdmin();

    const isAdminPage = window.location.pathname.toLowerCase().includes('admin');

    if (isAdminPage && !admin) {
        window.location.href = 'home.html';
        return;
    }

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

    await loadJobs();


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
