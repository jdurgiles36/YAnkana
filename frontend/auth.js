if (!window.supabaseClient) {
    window.supabaseClient = window.supabase.createClient(
        'https://gstmcqmzcqyncxrfhjdg.supabase.co',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdzdG1jcW16Y3F5bmN4cmZoamRnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA5MTI2OTIsImV4cCI6MjA4NjQ4ODY5Mn0.5zcucVCrZHJx1mn8bJ36Hu8KOd-Sr6RpiS6LvOla290'
    );
}
var supabase = window.supabaseClient;

async function register(email, password, userData) {
    try {
        // Registramos al usuario en la sección de autenticación central de Supabase
        // Pasamos todas las variables en metadata para que el Trigger las lea internamente
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    username: userData.username,
                    phone: userData.phone,
                    gender: userData.gender,
                    exp: userData.exp,
                    bday: userData.bday
                }
            }
        });

        if (authError) throw authError;
        if (!authData.user) throw new Error('No se pudo crear el usuario');

        // ¡GOLAZO! Ya no necesitas hacer inserts manuales a 'users' ni 'profiles' aquí.
        // La base de datos lo resolvió automáticamente mediante el Trigger.
        return { success: true, user: authData.user };
    } catch (error) {
        console.error('Error en registro:', error);
        return { success: false, error: error.message };
    }
}

async function login(email, password) {
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) throw error;
        
        return { success: true, user: data.user };
    } catch (error) {
        console.error('Error en login:', error);
        return { success: false, error: error.message };
    }
}

async function logout() {
    try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        return { success: true };
    } catch (error) {
        console.error('Error en logout:', error);
        return { success: false, error: error.message };
    }
}

window.auth = {
    register: register,
    login: login,
    logout: logout
};
