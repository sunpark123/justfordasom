import "dotenv/config";

import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";


function firebaseManager() {
    const app = getApps().length
        ? getApps()[0]
        : initializeApp({
            credential: cert({
                type: process.env.TYPE,
                projectId: process.env.PROJECT_ID,
                privateKeyId: process.env.PRIVATE_KEY_ID,
                privateKey: process.env.PRIVATE_KEY.replace(/\\n/g, "\n"),
                clientEmail: process.env.CLIENT_EMAIL,
                clientId: process.env.CLIENT_ID,
                authUri: process.env.AUTH_URL,
                token_Uri: process.env.TOKEN_URL,
                authProviderX509CertUrl: process.env.AUTH_PROVIDER_X509_CERT_URL,
                clientX509CertUrl: process.env.CLIENT_X509_CERT_URL,
                universeDomain: process.env.UNIVERSE_DOMAIN
            })
        });

    return getFirestore(app);
}

export default firebaseManager;