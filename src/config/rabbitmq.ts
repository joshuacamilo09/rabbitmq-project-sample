import dotenv from 'dotenv';
import amqp, { Channel } from 'amqplib';

//exectua o carregamento das variaveis de arquivo .env para process.env
dotenv.config();

//armazena o canal de comunicacao com rabbitMQ.Um canal é como uma sessão onde podemos criar filas, enviar e receber mensagens
//é uma variavel global para pudermos reutilizar a mesma conex~
let channel: Channel;

export async function connectRabbit() {
    if (channel){
        return channel; //se ja existe um canal conectado, retorna na hora, padrao singleton
    }
    else {
        const url = process.env.RABBITMQ_URL || 'amqp://localhost'; //rabbitmq a rodar localmente
        const connection = await amqp.connect(url); //estabelece a conexao
        channel = await connection.createChannel(); //cria o canal dentro da conexao
        return channel;
    }
}

//criar fila
export async function createQueue(queueName: string) {
    const channel = await connectRabbit(); //chama a outra funccao para garantir que temos um canal ativo
    await channel.assertQueue(queueName, { durable: true }); //cria a fila se nao existi ou verifica se existe
    return channel; //retorna o canal
    
    //durable: a fila sobrevive se o rabbitmq reiniciar, significa que a fila nao e perida, mas as mensagens dela so persistem se forem marcadas como persistentes tbm
}