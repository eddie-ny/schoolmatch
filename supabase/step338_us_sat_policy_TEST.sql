-- step338 TEST. Makes the change twice on a temporary copy of those programmes, checks it, then throws everything away.
-- It only reads the live tables, so the live pages are never blocked.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
set local statement_timeout = '50s';
create temp table sat (school_id uuid primary key, policy text not null) on commit drop;
insert into sat values
('00b20ba2-a7e9-4bc5-8df1-e5b0d2ac4807', 'not_considered'),
('03cbdb1f-f1f7-407a-938c-0b5f988c03eb', 'not_considered'),
('073b9813-47ac-4bdf-b374-edd46e177c33', 'not_considered'),
('075373c3-dfcf-4816-a2db-63c6699def4f', 'optional'),
('086afa9c-a457-42be-9a1a-6158af7ed007', 'not_considered'),
('09cb07ce-6917-4100-89dd-265eec5554c7', 'optional'),
('12d9e22d-240b-4500-8468-fce986f18ed7', 'optional'),
('13d3db35-1618-476c-a9c2-2c7f8e57d0c3', 'optional'),
('140601bf-b4b1-4270-965a-6095b4671353', 'not_considered'),
('149368aa-35c4-4993-8c27-778199cbda56', 'not_considered'),
('186a42c5-3069-4991-aafa-49206f0e112d', 'optional'),
('19c0a904-67c9-42a5-8664-dafeda384ed3', 'optional'),
('1d151a3c-f8ed-4b8a-9911-4c01d36bf391', 'optional'),
('2151ba91-5fcf-4365-a04c-e394696f650c', 'optional'),
('232f7190-304b-4deb-90e5-5bcd113c553d', 'optional'),
('244c13a4-3cde-4dc6-906a-deea624d21bc', 'not_considered'),
('2496ac7d-137e-40ae-b07b-4e0a0b612157', 'optional'),
('2574470e-77ba-4e6d-a61e-3822223fdacf', 'not_considered'),
('27eb7fc9-b18a-4078-acf2-7f9523deda5d', 'optional'),
('284a7079-b0dd-433b-8993-99d9197abdda', 'not_considered'),
('28a002e1-37c0-4b11-a2c5-f4db64f45a38', 'optional'),
('2b051796-b338-43cd-8bf8-77108407faaf', 'optional'),
('2ce904b4-b2ff-4345-a99e-a89ef32ef016', 'optional'),
('30d6c7a5-5f72-463b-9535-c5c2cbedd82a', 'not_considered'),
('33f128e1-0294-4855-9f51-58db9eb53bcb', 'optional'),
('3617859d-bfc4-4a8e-a8aa-9f8524a8aed7', 'not_considered'),
('3b9da11f-aee1-47bf-af00-abe656d77ab1', 'not_considered'),
('3d11f642-9827-453b-ac3b-7d7ecf53036d', 'optional'),
('3da909c3-707a-48c7-b209-f1d5541e419d', 'optional'),
('4006fb10-df11-4d20-a8f1-74d8992faa28', 'optional'),
('45b4c95a-8219-48ee-bf48-7b40bcce27c6', 'optional'),
('474e478e-2892-4168-bc13-5f67fc963e4f', 'not_considered'),
('4821c9dd-9807-446d-9edf-8292cceb8bc6', 'not_considered'),
('4c2c85b0-7e50-4ebb-a9d8-357ba32c66d7', 'not_considered'),
('4f1aa00f-420f-44bd-a95a-5c9d66ef4d7f', 'optional'),
('50b064e4-cdef-43a7-83dc-da9b8fae65b7', 'optional'),
('51b551f6-398f-4c96-a715-f623993fb50d', 'not_considered'),
('536fa242-8f17-4672-b2f2-7c489448642f', 'not_considered'),
('53cce07e-964b-41c3-8753-88591a79dad5', 'optional'),
('59ddc57e-5cfc-4554-913a-2b7c371a9a73', 'optional'),
('59f07a01-8c24-4815-825c-d360088a1a63', 'optional'),
('64279754-8063-4b8e-9ca6-e1e2f455e2a3', 'optional'),
('67fcde17-2c73-4b45-b501-1609fe5630fb', 'required'),
('6c6ca988-d351-4d11-b948-248326e5defb', 'not_considered'),
('6d40b3f9-222e-4962-8cec-6d2a90faab42', 'not_considered'),
('793c7c1a-4063-4450-9e7a-56eb2c7ef808', 'not_considered'),
('7aa9db6c-d13f-4289-b6c9-6aed6a727116', 'optional'),
('7d052d2c-2a7b-4863-aa37-b71c2fd443a6', 'not_considered'),
('7d3b1a23-8b6d-4f22-ac26-c0ad3212c41f', 'optional'),
('809a1136-86ce-484c-8ce0-7775a9a8569d', 'optional'),
('80dadd8c-4c34-428d-8dc1-9c61f24a428a', 'optional'),
('80dee13b-278e-4d95-b4a2-030e6ed61815', 'optional'),
('81faba1e-cdd4-4226-8feb-fbf76d9a42cb', 'optional'),
('8235670f-755f-45d2-922c-5df1413d729f', 'optional'),
('88b0a0e6-8dc1-4a74-869f-8a5e79a8334d', 'optional'),
('8b16a204-8101-4292-ac61-f6af5a453b4e', 'optional'),
('8c859f83-bafe-4841-83c7-68a2e228b990', 'not_considered'),
('8dfb99cc-c0d6-46d7-8c60-eee9fb15d1bb', 'not_considered'),
('93b852b8-da3f-41e6-809b-7b1f2f6d198d', 'optional'),
('98848520-217f-4093-b585-eda4ba4e1c4b', 'optional'),
('a0c45ce6-0e6f-4f5f-a76a-b3431d6ba7bf', 'optional'),
('a550cc20-c7d0-4d57-9b08-191e4d2caaea', 'optional'),
('aacc9fef-4e68-4ae0-94d0-e2c953a920f5', 'optional'),
('afda5b05-98cb-4d96-a0b4-092cab29c0f7', 'not_considered'),
('b20e6524-0058-45ec-a731-fd0b369c2df6', 'optional'),
('b4828ebf-1b7c-4321-8d6d-4be0097ea7ac', 'optional'),
('b681482f-b120-4ef0-a07e-90f2386c2ea6', 'not_considered'),
('b8222862-421a-4a40-9f2b-80b57197cab2', 'optional'),
('bba8a322-5fc6-49c4-9482-a629c447e0ce', 'not_considered'),
('be9aa186-1f16-4bba-b18b-fdcd871b1ec6', 'not_considered'),
('c1ae4044-228f-4a99-b4cb-1b3e90a05168', 'required'),
('c1c55ecf-74e3-4be6-b302-5f91c643fd72', 'optional'),
('c202fe47-6583-4dc4-9a90-43393cef296b', 'optional'),
('c33559e1-8fa1-40d9-bafc-01bd46ca767d', 'not_considered'),
('c504d833-234e-4737-887f-b81378ead2fb', 'optional'),
('c6be4a47-cdaa-4dfa-a295-c39bea025159', 'optional'),
('d09d2b8b-e105-4a20-a110-9b75d430f1df', 'optional'),
('d18c458f-58d3-4ed9-b31d-2797495817fe', 'optional'),
('d3493a16-994e-4ba2-9a36-da59f212e0a0', 'required'),
('d3514790-dfc1-43e7-b9ce-5b93b90aff60', 'optional'),
('d383d5eb-4a49-439c-b2e2-dbe050fec658', 'not_considered'),
('d4e2cb42-9f7b-4bb0-9cce-3a81e80ca5e2', 'not_considered'),
('d67deb39-6001-4cd3-a402-ea7d6a4d2ca9', 'optional'),
('e071d605-4488-45a0-81d7-22ccdeb9f9ed', 'optional'),
('e4d246c8-160a-4456-9903-a690fe3e0c06', 'not_considered'),
('e5e74b39-dca8-41ed-90a7-0d457e1ceab8', 'optional'),
('e6d81a3c-fbf4-4790-96f1-dc307590c39e', 'optional'),
('e979c838-3c07-4002-b975-7a75c2e59598', 'optional'),
('eb290134-8f03-4cf0-bc03-8aa6e21b8acb', 'optional'),
('ed259fc0-a708-40c7-84be-c5d8e3edbb3c', 'not_considered'),
('f0a431bf-11f0-49bd-a4f4-0eb5deb8fab0', 'optional'),
('f466eb7e-b287-4cff-a2ba-c9bbbc4b2ea3', 'optional'),
('f9cad0f7-4eec-401c-9f66-9fb5a30f14a0', 'not_considered'),
('f9e42c38-2d0f-401e-9210-1ee2da5d0619', 'optional'),
('fb6e1ee2-b6e1-4f1f-90e1-20e3611483bd', 'optional'),
('fd0d0c23-1d5f-4b5d-8db1-c289ec9e6b70', 'required'),
('fd7f4821-0f58-4dd4-ba71-290386e62e75', 'not_considered'),
('fdbbceec-ad61-4eea-a3f2-f185f26da921', 'not_considered');
create temp table t on commit drop as select p.id, p.school_id, p.level, p.sat_policy, p.sat_policy as before from public.programs p where p.school_id in (select school_id from sat);
update pg_temp.t p set sat_policy = s.policy from sat s where p.school_id = s.school_id and p.level = 'Undergraduate' and p.sat_policy is null
  and p.id not in ('0133be87-19ee-482d-ab04-d91a4740009b', '1a59154b-8d1b-4b9d-9470-ab1755def3fd', '27c879a0-f1b8-4b30-9d58-70bb1104570c', '2d474035-dec1-4e7a-939f-d3af2f3cfbd2', '5194861b-e74d-490f-85e2-7e32861125b2', '6345ebd8-b9cc-4a36-8cb3-bcacd8e932ad', '65e7da47-26c5-4963-87db-210e21b10bb8', '78445bb8-b18c-488c-b1b2-8d72a2bbc99a', '8953ea0d-b985-42d9-a5ed-fe6953facd54', '921ff366-1ecc-482b-ac49-978d7f7c4d39', '95a81ed8-0607-4c46-b437-6a117bc9609e', 'd3786e47-b25d-4de5-9a45-6939e30d8fe1', 'de0b98b7-33d7-418f-a9ac-b445094f680a');
do $$
declare n int;
begin
  select count(*) into n from sat s left join schools c on c.id = s.school_id and c.country = 'United States' where c.id is null;
  if n > 0 then raise exception 'FAIL: % schools are not US schools in the database', n; end if;
  select count(*) into n from pg_temp.t where sat_policy is distinct from before;
  if n <> 4542 then raise exception 'FAIL: filled %, expected 4542', n; end if;
  select count(*) into n from pg_temp.t where sat_policy is distinct from before and (before is not null or level <> 'Undergraduate');
  if n > 0 then raise exception 'FAIL: % rules on the wrong programmes', n; end if;
  select count(*) into n from pg_temp.t where sat_policy is not null and sat_policy not in ('required', 'optional', 'not_considered');
  if n > 0 then raise exception 'FAIL: % unknown rules', n; end if;
  select count(*) into n from pg_temp.t where level = 'Undergraduate' and sat_policy is null;
  if n <> 13 then raise exception 'FAIL: % left empty at these schools, expected 13', n; end if;
  update pg_temp.t p set sat_policy = s.policy from sat s where p.school_id = s.school_id and p.level = 'Undergraduate' and p.sat_policy is null
  and p.id not in ('0133be87-19ee-482d-ab04-d91a4740009b', '1a59154b-8d1b-4b9d-9470-ab1755def3fd', '27c879a0-f1b8-4b30-9d58-70bb1104570c', '2d474035-dec1-4e7a-939f-d3af2f3cfbd2', '5194861b-e74d-490f-85e2-7e32861125b2', '6345ebd8-b9cc-4a36-8cb3-bcacd8e932ad', '65e7da47-26c5-4963-87db-210e21b10bb8', '78445bb8-b18c-488c-b1b2-8d72a2bbc99a', '8953ea0d-b985-42d9-a5ed-fe6953facd54', '921ff366-1ecc-482b-ac49-978d7f7c4d39', '95a81ed8-0607-4c46-b437-6a117bc9609e', 'd3786e47-b25d-4de5-9a45-6939e30d8fe1', 'de0b98b7-33d7-418f-a9ac-b445094f680a');
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL: the second run changed % rows', n; end if;
  raise exception 'TEST PASSED, rolled back';
end $$;
rollback;
