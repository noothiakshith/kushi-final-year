import fs from 'fs';
import axios from 'axios';
import FormData from 'form-data';

const BASE_URL = 'http://localhost:5001/api';
let token = '';
let groupId = '';

async function runTest() {
    try {
        console.log('1. Signing up user for test...');
        const userSuffix = Date.now();
        await axios.post(`${BASE_URL}/auth/signup`, {
            username: `testuser_${userSuffix}`,
            email: `test${userSuffix}@example.com`,
            password: 'password123'
        });

        console.log('2. Logging in...');
        const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
            username: `testuser_${userSuffix}`,
            password: 'password123'
        });
        token = loginRes.data.token;
        console.log(`Login successful! Token: ${token.slice(0, 15)}...`);

        const authConfig = { headers: { Authorization: `Bearer ${token}` } };

        console.log('3. Creating a study group...');
        const groupRes = await axios.post(`${BASE_URL}/groups`, {
            name: 'Test Study Group',
            description: 'Testing PDF RAG'
        }, authConfig);
        groupId = groupRes.data.id;
        console.log(`Group created: ${groupId}`);

        console.log('4. Uploading PDF to group messages...');
        const formData = new FormData();
        formData.append('content', 'Here is my resume/document');
        formData.append('file', fs.createReadStream('./akshith-latest (1).pdf'));

        const uploadRes = await axios.post(`${BASE_URL}/messages/${groupId}`, formData, {
            headers: {
                ...authConfig.headers,
                ...formData.getHeaders()
            }
        });
        console.log(`Message with PDF created: ${uploadRes.data.id}`);

        console.log('Waiting 10 seconds for Mistral to process chunks and generate embeddings...');
        await new Promise(resolve => setTimeout(resolve, 10000));

        console.log('5. Asking the Bot a question about the PDF...');
        const qRes = await axios.post(`${BASE_URL}/messages/${groupId}/ask-bot`, {
            question: "What is this document about? Give me a brief summary of its contents based on the uploaded file."
        }, authConfig);

        console.log('\n--- BOT RESPONSE ---');
        console.log(qRes.data.botMessage.content);
        console.log('--------------------\n');

    } catch (err: any) {
        if (err.response) {
            console.error('Test failed with response:', err.response.status, err.response.data);
        } else {
            console.error('Test failed with message:', err.message);
        }
    }
}

runTest();
