"""Only the local Docker database. Fixtures are isolated by random company UUID and removed."""
import subprocess,uuid,json,concurrent.futures
CMD=['docker','exec','-i','supabase_db_longanimosapp','psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1']
def sql(query,check=True):
 p=subprocess.run(CMD,input=query,text=True,capture_output=True,timeout=30)
 if check and p.returncode:raise RuntimeError(p.stderr)
 return p
quote=lambda value:"'"+str(value).replace("'","''")+"'"
u,company,member,customer,equipment=[str(uuid.uuid4()) for _ in range(5)]
auth="set local role authenticated;select set_config('request.jwt.claims',"+quote(json.dumps({'sub':u,'aal':'aal1'}))+",true);"
payload="jsonb_build_object('customer_id',"+quote(customer)+",'equipment_id',"+quote(equipment)+",'starts_at',to_char((now()-interval '1 hour') at time zone 'America/Bahia','YYYY-MM-DD\"T\"HH24:MI'),'ends_at',to_char((now()+interval '1 day') at time zone 'America/Bahia','YYYY-MM-DD\"T\"HH24:MI'),'total','100.00')"
def op(action,payload):return "select public.execute_rental_operation("+quote(company)+","+quote(uuid.uuid4())+","+quote(action)+","+payload+");"
def race(first,second,expected):
 p=subprocess.Popen(CMD,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 p.stdin.write('begin;'+auth+first+"select 'LOCKED';select pg_sleep(1);commit;");p.stdin.close()
 while True:
  line=p.stdout.readline()
  if not line:raise RuntimeError('First transaction stopped: '+p.stderr.read())
  if line.strip()=='LOCKED':break
 loser=sql('begin;'+auth+second+'commit;',False)
 remaining=p.stdout.read();errors=p.stderr.read();p.wait(timeout=10)
 assert p.returncode==0,errors
 assert loser.returncode!=0 and expected in loser.stderr,loser.stderr
try:
 sql(f"insert into auth.users(id) values('{u}');insert into public.companies(id,name) values('{company}','Teste concorrência isolado');insert into public.memberships(id,company_id,user_id,role) values('{member}','{company}','{u}','service_sales');insert into public.membership_permissions values('{member}','company.read');insert into public.customers(id,company_id,name,created_by) values('{customer}','{company}','Cliente teste','{u}');insert into public.equipment(id,company_id,code,name,created_by) values('{equipment}','{company}','RACE','Equipamento teste','{u}');")
 race(op('rental.create',payload),op('rental.create',payload),'exclusion constraint')
 count=sql(f"select count(*) from public.rentals where company_id='{company}';").stdout.strip();assert count=='1',count
 rental=sql(f"select id from public.rentals where company_id='{company}';").stdout.strip()
 payment="jsonb_build_object('rental_id',"+quote(rental)+",'amount','80.00','method','pix')"
 race(op('payment.receive',payment),op('payment.receive',payment),'Payment exceeds balance')
 total=sql(f"select sum(amount)::text from public.rental_payments where company_id='{company}';").stdout.strip();assert total=='80.00',total
 print('PASS: simultaneous bookings result in one reservation; simultaneous receipts cannot overpay.')
finally:
 sql('begin;'+''.join(f"delete from {table} where company_id='{company}';" for table in ['private.operation_requests','public.rental_events','public.rental_payments','public.rentals','public.equipment','public.customers','public.company_audit_events'])+f"delete from public.membership_permissions where membership_id='{member}';delete from public.memberships where company_id='{company}';delete from public.companies where id='{company}';delete from auth.users where id='{u}';commit;")
