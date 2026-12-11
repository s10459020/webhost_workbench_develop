<?php
// Ephemeral research signing helper: private key only in subprocess memory/temporary stdin.
$q=json_decode(stream_get_contents(STDIN),true,16,JSON_THROW_ON_ERROR);
if($q['op']==='key'){$k=sodium_crypto_sign_keypair();echo json_encode(['public'=>base64_encode(sodium_crypto_sign_publickey($k)),'secret'=>base64_encode(sodium_crypto_sign_secretkey($k))]);}
else echo base64_encode(sodium_crypto_sign_detached(base64_decode($q['payload'],true),base64_decode($q['secret'],true)));
