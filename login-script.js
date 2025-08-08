// Import Firebase modules using full CDN URLs for browser compatibility
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-analytics.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    sendPasswordResetEmail,
    updateProfile,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";
import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";


// --- Firebase Configuration ---
// This object MUST exactly match the configuration from your Firebase project settings.
const firebaseConfig = {
  apiKey: "AIzaSyDLmjW36vhbyFFY8Q0JzkoHOYn1dlCwrHQ",
  authDomain: "ecotrack-c3162.firebaseapp.com",
  projectId: "ecotrack-c3162",
  storageBucket: "ecotrack-c3162.firebasestorage.app",
  messagingSenderId: "820321638558",
  appId: "1:820321638558:web:8f8009136360e5fbaf438f",
  measurementId: "G-K699E5DT0L"
};

// --- Initialize Firebase Services ---
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Google Auth Provider Setup ---
const googleProvider = new GoogleAuthProvider();
// **Key Change**: This forces the account selection prompt every time.
// This helps avoid issues when a user is logged into multiple Google accounts.
googleProvider.setCustomParameters({
  prompt: 'select_account'
});


// --- Main Script Execution ---
document.addEventListener('DOMContentLoaded', () => {

    // --- Element Selections ---
    const forms = {
        signin: document.getElementById('signin-form'),
        signup: document.getElementById('signup-form'),
        forgot: document.getElementById('forgot-form')
    };

    const submitButtons = {
        signin: document.querySelector('#signin .auth-btn.primary'),
        signup: document.querySelector('#signup .auth-btn.primary'),
        forgot: document.querySelector('#forgot-password .auth-btn.primary')
    };

    let currentForm = 'signin';

    // --- Event Listeners ---

    // Listeners for Sign In / Sign Up toggle
    document.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.addEventListener('click', (e) => switchForm(e.currentTarget.dataset.form));
    });

    // Listener for "Forgot Password?"
    document.querySelector('.forgot-password').addEventListener('click', (e) => {
        e.preventDefault();
        switchForm('forgot');
    });

    // Listener for "Back to Sign In"
    document.getElementById('back-to-signin-btn').addEventListener('click', (e) => {
        e.preventDefault();
        switchForm('signin');
    });

    // Form submission listeners
    document.getElementById('signin').addEventListener('submit', (e) => {
        e.preventDefault();
        handleSignIn();
    });
    document.getElementById('signup').addEventListener('submit', (e) => {
        e.preventDefault();
        handleSignUp();
    });
    document.getElementById('forgot-password').addEventListener('submit', (e) => {
        e.preventDefault();
        handlePasswordReset();
    });

    // Google "Continue" button listeners
    document.querySelectorAll('.google-btn').forEach(btn => {
        btn.addEventListener('click', (e) => handleGoogleAuth(e.currentTarget));
    });

    // Password visibility toggle listeners
    document.querySelectorAll('.password-toggle').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const input = e.currentTarget.previousElementSibling;
            if (input) togglePasswordVisibility(input, e.currentTarget);
        });
    });

    // Password strength meter listener
    const signupPasswordInput = document.getElementById('signup-password');
    if(signupPasswordInput) {
        signupPasswordInput.addEventListener('input', (e) => checkPasswordStrength(e.target.value));
    }

    // --- Core Functions ---

    /**
     * Switches the visible authentication form.
     * @param {string} formType - The form to show: 'signin', 'signup', or 'forgot'.
     */
    function switchForm(formType) {
        if (formType === currentForm) return;

        if (forms[currentForm]) forms[currentForm].classList.remove('active');
        if (forms[formType]) forms[formType].classList.add('active');

        if (formType === 'signin' || formType === 'signup') {
            document.querySelectorAll('.toggle-btn').forEach(btn => btn.classList.remove('active'));
            const targetBtn = document.querySelector(`.toggle-btn[data-form="${formType}"]`);
            if (targetBtn) targetBtn.classList.add('active');

            const slider = document.querySelector('.toggle-slider');
            if (slider) {
                slider.style.transform = formType === 'signup' ? 'translateX(calc(100% - 0.5rem))' : 'translateX(0)';
            }
        }
        currentForm = formType;
    }

    /**
     * Handles sign-in with email and password.
     */
    async function handleSignIn() {
        const email = document.getElementById('signin-email').value;
        const password = document.getElementById('signin-password').value;
        if (!email || !password) return showErrorModal('Please fill in both email and password.');

        showLoadingState(submitButtons.signin, "Signing In...");
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            await setDoc(doc(db, 'users', userCredential.user.uid), { lastLogin: serverTimestamp() }, { merge: true });
            showSuccessModal('Welcome back! Redirecting...');
            setTimeout(() => window.location.href = 'homepage.html', 2000);
        } catch (error) {
            handleAuthError(error);
        } finally {
            hideLoadingState(submitButtons.signin, "Sign In");
        }
    }

    /**
     * Handles new user registration.
     */
    async function handleSignUp() {
        const name = document.getElementById('signup-name').value;
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;
        const confirmPassword = document.getElementById('confirm-password').value;
        const terms = document.getElementById('terms-agreement').checked;

        if (password !== confirmPassword) return showErrorModal('Passwords do not match.');
        if (!terms) return showErrorModal('You must agree to the Terms & Conditions.');

        showLoadingState(submitButtons.signup, "Creating Account...");
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;
            await updateProfile(user, { displayName: name });
            await createUserDocument(user, name);
            showSuccessModal('Account created! Welcome to EcoTrack.');
            setTimeout(() => window.location.href = 'homepage.html', 2000);
        } catch (error) {
            handleAuthError(error);
        } finally {
            hideLoadingState(submitButtons.signup, "Create Account");
        }
    }

    /**
     * Handles the Google Sign-In popup flow.
     * @param {HTMLElement} button - The button that was clicked.
     */
    async function handleGoogleAuth(button) {
        showLoadingState(button, "Continuing...");
        try {
            const result = await signInWithPopup(auth, googleProvider);
            const user = result.user;
            const userDocRef = doc(db, 'users', user.uid);
            const userDoc = await getDoc(userDocRef);

            if (!userDoc.exists()) {
                await createUserDocument(user, user.displayName);
            } else {
                await setDoc(userDocRef, { lastLogin: serverTimestamp() }, { merge: true });
            }
            showSuccessModal('Signed in with Google! Redirecting...');
            setTimeout(() => window.location.href = 'homepage.html', 2000);
        } catch (error) {
            handleAuthError(error);
        } finally {
            hideLoadingState(button, "Continue with Google");
        }
    }

    /**
     * Handles the password reset flow.
     */
    async function handlePasswordReset() {
        const email = document.getElementById('reset-email').value;
        if (!email) return showErrorModal('Please enter your email address.');
        
        showLoadingState(submitButtons.forgot, "Sending...");
        try {
            await sendPasswordResetEmail(auth, email);
            showSuccessModal('Password reset link sent! Please check your email.');
        } catch (error) {
            handleAuthError(error);
        } finally {
            hideLoadingState(submitButtons.forgot, "Send Reset Link");
        }
    }

    // --- Helper & Utility Functions ---

    async function createUserDocument(user, displayName) {
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, {
            uid: user.uid,
            email: user.email,
            displayName: displayName,
            photoURL: user.photoURL || null,
            createdAt: serverTimestamp(),
            lastLogin: serverTimestamp(),
            carbonFootprint: { transport: 0, food: 0, energy: 0, total: 0 },
        });
    }

    function togglePasswordVisibility(input, button) {
        const icon = button.querySelector('i');
        if (input.type === 'password') {
            input.type = 'text';
            icon.classList.replace('fa-eye', 'fa-eye-slash');
        } else {
            input.type = 'password';
            icon.classList.replace('fa-eye-slash', 'fa-eye');
        }
    }

    function checkPasswordStrength(password) {
        const strengthFill = document.querySelector('.strength-fill');
        const strengthText = document.querySelector('.strength-text');
        if (!strengthFill || !strengthText) return;

        let strength = 0;
        if (password.length > 5) strength++;
        if (password.length > 7) strength++;
        if (/[A-Z]/.test(password)) strength++;
        if (/[0-9]/.test(password)) strength++;
        if (/[^A-Za-z0-9]/.test(password)) strength++;

        const colors = ['#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#27ae60'];
        const labels = ['Weak', 'Weak', 'Fair', 'Good', 'Strong'];

        strengthFill.style.width = `${(strength / 5) * 100}%`;
        strengthFill.style.backgroundColor = colors[strength - 1] || '#eee';
        strengthText.textContent = labels[strength - 1] || 'Strength';
    }
    
    function showLoadingState(button, loadingText = "Loading...") {
        button.classList.add('loading');
        button.disabled = true;
        const textElement = button.querySelector('.btn-text') || button.querySelector('span');
        if (textElement) textElement.textContent = loadingText;
    }
    
    function hideLoadingState(button, originalText = "Submit") {
        button.classList.remove('loading');
        button.disabled = false;
        const textElement = button.querySelector('.btn-text') || button.querySelector('span');
        if (textElement) textElement.textContent = originalText;
    }

    function showSuccessModal(message) {
        const modal = document.getElementById('success-modal');
        if (modal) {
            modal.querySelector('.modal-message').textContent = message;
            modal.classList.add('active');
            setTimeout(() => modal.classList.remove('active'), 3000);
        }
    }

    function showErrorModal(message) {
        const modal = document.getElementById('error-modal');
        if (modal) {
            modal.querySelector('#error-message').textContent = message;
            modal.classList.add('active');
        }
    }

    function handleAuthError(error) {
        let message;
        switch (error.code) {
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential':
                message = 'Invalid email or password. Please try again.';
                break;
            case 'auth/email-already-in-use':
                message = 'An account already exists with this email address.';
                break;
            case 'auth/weak-password':
                message = 'Password must be at least 6 characters long.';
                break;
            case 'auth/invalid-email':
                message = 'Please enter a valid email address.';
                break;
            case 'auth/popup-closed-by-user':
                // This is not a critical error, so we can just log it or do nothing.
                console.log('User closed the sign-in popup.');
                return; // Exit the function early
            case 'auth/network-request-failed':
                message = 'Network error. Please check your internet connection.';
                break;
            default:
                message = 'An unknown error occurred. Please try again.';
                console.error('Authentication Error:', error);
                break;
        }
        showErrorModal(message);
    }
});