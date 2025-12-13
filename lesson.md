# "Hello Word"
(usando o cliente amqp.node)

- Nesta parte do tutorial, vamos escrever dois programas em javascript; um producer: evia uma única mensagem e um consumer que recebe mensagens e as imprime. Vamos encobrir alguns detalhes na API amqp.node, e vamos focar mais na cena simples do "hello word" nas mensagens. 


Num diagramo textual abaixo temos:

P -> "hello" -> C

P -> producer
C -> consumer
- queue: Caixa no meio, é um buffer de mensagem que o rabbitMQ mantém em nome do consumer


## A biblioteca do cliente amqp.node

* RabbitMQ fala vários protocolos. Nesse mini projeto de teste usamos o amqp 0-9-1, que é um protocolo aberto e de uso geral para mensagens. Há varios clientes para o rabbitmQ em muitos idiomas diferentes. 

- Usaremos o cliente amqp.node nesse tutorial

PRODUTOR → Fila → CONSUMIDOR
  (envia)      (aguarda)  (processa)
                            ↓
                        ACK ou NACK
                            ↓
                    (confirma/rejeita)


O problema que ACK e NACK resolve: 

Se o worker cair no meio do processamento, a mensagem é perdida pra sempre.

noAck: true -> Mensagem é automaticamente confirmada ao ser entregue (perigoso)
noAck: false -> Tem de confirmar manualmente (seguro)


# ACK: CONFIRMAÇÃO DE SUCESSO

ACK = Acknowledgment = "Recebi e processei com sucesso, pode deletar"

channel.ack(message)

* Usamos ack quando terminamos de processar a mensagem com sucesso, exemplo: 

channel.consume('emails', async (msg) => {
  if (msg) {
    try {
      const { to, subject, body } = JSON.parse(msg.content.toString());
      
      // Processar
      await sendEmail(to, subject, body);
      await logToDatabase({ to, status: 'sent' });
      
      // ✅ Sucesso! Confirmar
      channel.ack(msg);
      console.log('Email enviado e confirmado!');
      
    } catch (error) {
      // Trataremos erros com NACK
    }
  }
});

### ACK com multiplas mensagens

// Confirmar TODAS as mensagens até esta
channel.ack(msg, true);  // multiple=true

// Confirmar APENAS esta mensagem
channel.ack(msg, false); // multiple=false (padrão)
```

**Exemplo prático:**
```
Fila: [msg1, msg2, msg3, msg4, msg5]
Você processou: msg1, msg2, msg3

channel.ack(msg3, true);  // Confirma msg1, msg2 E msg3 de uma vez!


# NACK - REJEIÇÂO DE MENSAGEM

NACK = Negative Acknowledgment = "Não consegui processar!"

Parametros do NACK

1. msg - A mensagem a rejeitar
channel.nack (msg, false, true)

2. allUpTo (multiplas mensagens)

channel.nack(msg, false, true) //apenas esta mensagem
channel.nack(msg, true, true) //esta + todas anteriores


3. requeue (recolocar na fila ?)

- Recolocar na fila (tentar novamente)
channel.nack(msg, false, true)

- Descartar mensagem (nao tentar mais)
channel.nack(msg, false, false)


Quando usar cada opção ?

NACK com requeue= true (tentar novamente)
Usar quando o erro é temporario: 

- Banco de dados fora do ar 
- API externa timeout
- Sem conexão de rede

exemplo: 

channel.consume('emails', async (msg) => {
  if (msg) {
    try {
      await sendEmail(...);
      channel.ack(msg);
    } catch (error) {
      if (error.code === 'ETIMEDOUT') {
        console.log('⏰ Timeout! Tentando novamente...');
        channel.nack(msg, false, true); // ♻️ Recolocar na fila
      }
    }
  }
});

NACK com reqeue=false (descartar)

Usar quando o erro é permanente: 

- Email invalido
- Dados corrompidos
- Erro de validação

exemplo: 

channel.consume('emails', async (msg) => {
  if (msg) {
    try {
      const { to } = JSON.parse(msg.content.toString());
      
      if (!isValidEmail(to)) {
        console.log('❌ Email inválido!');
        channel.nack(msg, false, false); // 🗑️ Descartar
        return;
      }
      
      await sendEmail(to, ...);
      channel.ack(msg);
      
    } catch (error) {
      // Erro inesperado
      console.error('Erro:', error);
      channel.nack(msg, false, false); // 🗑️ Descartar
    }
  }
});

4. O perigo do requeue infinito

Problema: Loop Infnito

// ❌ CÓDIGO PERIGOSO!
channel.consume('emails', async (msg) => {
  if (msg) {
    try {
      const data = JSON.parse(msg.content.toString()); // Sempre dá erro!
      await sendEmail(data);
      channel.ack(msg);
    } catch (error) {
      channel.nack(msg, false, true); // ♻️ Loop infinito!
    }
  }
});

Se o JSON.parse() sempre falhar, a mensagem fica voltando imediatamente!

Solução: verificar se é redelivered

channel.consume('emails', async (msg) => {
  if (msg) {
    const isRetry = msg.fields.redelivered;
    
    try {
      await sendEmail(...);
      channel.ack(msg);
    } catch (error) {
      if (isRetry) {
        // Já tentou uma vez, descartar!
        console.log('❌ Segunda falha, descartando...');
        channel.nack(msg, false, false); // 🗑️
      } else {
        // Primeira falha, tentar novamente
        console.log('⏰ Primeira falha, retentando...');
        channel.nack(msg, false, true); // ♻️
      }
    }
  }
});


# Prefetch

- Controla quantas mensagens não confirmadas um consumidor pode ter 

channel.prefetch(1);  // Processar 1 por vez
channel.prefetch(10); // Processar até 10 simultaneamente


* Por que é Importante?

**Sem prefetch:**

Worker recebe: [msg1, msg2, msg3, msg4, msg5, ...]
Todas de uma vez! 💥 Sobrecarga!


* Com prefetch=1:

Worker recebe: [msg1]
Processa msg1 → ACK
Worker recebe: [msg2]
Processa msg2 → ACK
...