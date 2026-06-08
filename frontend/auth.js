if (!window.supabaseClient) {
    window.supabaseClient = window.supabase.createClient(
        'https://gstmcqmzcqyncxrfhjdg.supabase.co',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdzdG1jcW16Y3F5bmN4cmZoamRnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA5MTI2OTIsImV4cCI6MjA4NjQ4ODY5Mn0.5zcucVCrZHJx1mn8bJ36Hu8KOd-Sr6RpiS6LvOla290'
    );
}
var supabase = window.supabaseClient;

async function register(email, password, userData) {
    try {
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    user: userData.username,
                }
            }
        });

        if (authError) throw authError;
        if (!authData.user) throw new Error('No se pudo crear el usuario');

        const { data: user, error: userError } = await supabase
            .from('users')
            .insert([{
                id: authData.user.id,
                username: userData.username,
                autorizado: false,
                phone: userData.phone,
                gender: userData.gender,
                exp: userData.exp,
                bday: userData.bday
            }])
            .select()
            .single();

        if (userError) {
            console.error('Error al crear usuario en tabla:', userError);
            throw userError;
        }

        const { error: profileError } = await supabase
            .from('profiles')
            .insert([{
                id: authData.user.id,
                email: email,
                role: 'user'
            }]);

        if (profileError) console.warn('Error en profile:', profileError);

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
