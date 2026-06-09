sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("vendorpricerevision2.0.controller.VPRRequest", {

        onInit: function () {

            var oLocalModel = new sap.ui.model.json.JSONModel({ items: [] });
            this.getView().setModel(oLocalModel, "localModel");
            var oUIModel = new sap.ui.model.json.JSONModel({
                showInvoiceFields: false,
                showExtraColumns: false, 
                showApproveBtn: true, 
                showConfirm: false
            });
            this.getView().setModel(oUIModel, "ui");

        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteView1");                
        },

        onConfirm: function () {
            var oModel = this.getOwnerComponent().getModel("stepModel");
            oModel.setProperty("/step4", true);
            MessageToast.show("Confirm Successfully");
            this.getView().getModel("ui").setProperty("/showConfirm", false);
            // this.getOwnerComponent().getRouter().navTo("VPRPark");
            // MessageToast.show("Confirmed Successfully",{
            //         onClose: () => {
            //             this.getOwnerComponent().getRouter().navTo("VPRPark");
            //         }
            //     }
            // );
        },

        onToggleColumns: function () {
            var oUIModel = this.getView().getModel("ui");
            var bCurrent = oUIModel.getProperty("/showExtraColumns");
            oUIModel.setProperty("/showExtraColumns", !bCurrent);
        },

        onExecute: function () {

            var that = this;
            var oView = this.getView();
            var sVPRNo = this.byId("VPRNO_input1").getValue();

            if (!sVPRNo) {
                MessageToast.show("Please Enter VPR NO");
                return;
            }

            var oFilter = new Filter("VPRNO", FilterOperator.EQ, sVPRNo);

            oView.setBusy(true);

            this.getView().getModel("YY1_NEWVPRCBO_CDS").read("/YY1_NEWVPRCBO", {
                filters: [oFilter],
                success: function (oData) {
                    var results = oData.results || [];

                    that.getView().getModel("ui").setProperty("/showApproveBtn", true);

                    var oTotals = {
                        VPRNO: "Total",
                        GRNQty: 0,
                        MIROQTY: 0,
                        PurRetQty: 0,
                        DeltaAmt: 0,
                        InvAmtwoTax: 0,
                        TotalInvAmt: 0
                    };

                    results.forEach(function (item) {
                        oTotals.GRNQty += Number(item.GRNQty) || 0;
                        oTotals.MIROQTY += Number(item.MIROQTY) || 0;
                        oTotals.PurRetQty += Number(item.PurRetQty) || 0;
                        oTotals.DeltaAmt += Number(item.DeltaAmt) || 0;
                        oTotals.InvAmtwoTax += Number(item.InvAmtwoTax) || 0;
                        oTotals.TotalInvAmt += Number(item.TotalInvAmt) || 0;
                    });

                    oTotals.isTotal = true;
                    results.push(oTotals);

                    that.getView().getModel("localModel").setProperty("/items", results);
                    if (results.length > 0) {
                        that.getView().getModel("ui").setProperty("/showInvoiceFields", true);
                    }
                    oView.setBusy(false);
                },
                error: function () {
                    MessageToast.show("Error fetching data");
                    oView.setBusy(false);
                }
            });
        },

        Decimal: function (value, isTotal) {

            if (isTotal) {
                return "";
            }

            if (value === null || value === undefined || value === "") {
                return "";
            }

            var num = Number(value);
            if (isNaN(num)) {
                return "";
            }

            return num.toFixed(2);
        },

        Request: function () {

            var that = this;
            var oView = this.getView();
            var oModel = oView.getModel("YY1_NEWVPRCBO_CDS");
            var aModel = oView.getModel("API_SUPPLIERINVOICE_PROCESS_SRV");
            var aData = oView.getModel("localModel").getProperty("/items");
            var sInvoiceNo = this.byId("SupplierInvoiceNo_input").getValue();
            var sFromDate = this.byId("SupplierInvoiceFromDate").getValue();

            if (!sInvoiceNo) {
                MessageToast.show("Please enter Supplier Invoice No");
                return;
            }

            if (!sFromDate) {
                MessageToast.show("Please select Invoice Date");
                return;
            }

            if (!aData || aData.length === 0) {
                MessageToast.show("No records found");
                return;
            }

            var aRequest = aData.filter(function(row){
                return row.NewSupplInvNo && row.NewSupplInvNo.trim() !== "";
            });

            if (aRequest.length > 0) {
                MessageBox.error("Request Is Already Created");
                return;
            }

            var aValidData = aData.filter(function(row){
                return row.VPRNO !== "Total";
            });

            var sInvoiceNoTrim = sInvoiceNo.trim();

            var aSuppliers = [...new Set(aValidData.map(item => item.Supplier))];

            var aSupplierFilters = aSuppliers.map(function(sSupplier){
                return new Filter("InvoicingParty", FilterOperator.EQ, sSupplier);
            });

            var oSupplierORFilter = new Filter({filters: aSupplierFilters,and: false});

            var oFinalFilter = new Filter({filters: [new Filter("SupplierInvoiceIDByInvcgParty", FilterOperator.EQ, sInvoiceNoTrim), oSupplierORFilter],and: true});

            oView.setBusy(true);

            aModel.read("/A_SupplierInvoice", {
                filters: [oFinalFilter],
                success: function (oData) {

                    if (oData.results && oData.results.length > 0) {

                        oView.setBusy(false);

                        var aMatchedSuppliers = [ ...new Set(oData.results.map(r => r.InvoicingParty))];

                        MessageBox.warning(
                            "Invoice already used for Supplier(s): " + aMatchedSuppliers.join(", ") + 
                            "\nDo you want to continue for remaining suppliers?",
                            {
                                actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                                emphasizedAction: MessageBox.Action.YES,

                                onClose: function (sAction) {

                                    if (sAction === MessageBox.Action.YES) {

                                        var aFilteredData = aValidData.filter(function(item){
                                            return !aMatchedSuppliers.includes(item.Supplier);
                                        });

                                        if (aFilteredData.length === 0) {
                                            MessageBox.error("All suppliers already have this invoice.");
                                            return;
                                        }
                                        that._updateRecords(aFilteredData, sInvoiceNoTrim, sFromDate);
                                    }
                                }
                            }
                        );
                        return;
                    }

                    var aPromises = [];

                    aValidData.forEach(function (item) {
                        var sPath = "/YY1_NEWVPRCBO(guid'" + item.SAP_UUID + "')";
                        var payload = {
                            NewSupplInvNo: sInvoiceNoTrim,
                            NewSupplInvDate: sFromDate
                        };

                        var p = new Promise(function (resolve, reject) {
                            oModel.update(sPath, payload, {
                                success: resolve,
                                error: reject
                            });
                        });

                        aPromises.push(p);
                    });

                    Promise.allSettled(aPromises).then(function (results) {

                        oView.setBusy(false);

                        var failCount = results.filter(r => r.status === "rejected").length;

                        if (failCount > 0) {
                            MessageBox.error("Some Records Failed To Request");
                        } else {
                            MessageBox.success("Request Created Successfully");
                            that.getView().getModel("ui").setProperty("/showApproveBtn", false);
                            that.getView().getModel("ui").setProperty("/showConfirm", true);
                        }

                    }).catch(function () {
                        oView.setBusy(false);
                    });
                },
                error: function () {
                    oView.setBusy(false);
                    MessageBox.error("Error while validating Supplier Invoice");
                }
            });
        },

        _updateRecords: function(aData, sInvoiceNo, sFromDate) {

            var that = this;
            var oView = this.getView();
            var oModel = oView.getModel("YY1_NEWVPRCBO_CDS");

            oView.setBusy(true);

            var aPromises = [];

            aData.forEach(function (item) {

                var sPath = "/YY1_NEWVPRCBO(guid'" + item.SAP_UUID + "')";

                var payload = {
                    NewSupplInvNo: sInvoiceNo,
                    NewSupplInvDate: sFromDate
                };

                var p = new Promise(function (resolve, reject) {
                    oModel.update(sPath, payload, {
                        success: resolve,
                        error: reject
                    });
                });

                aPromises.push(p);
            });

            Promise.allSettled(aPromises).then(function (results) {

                oView.setBusy(false);

                var failCount = results.filter(r => r.status === "rejected").length;

                if (failCount > 0) {
                    MessageBox.error("Some Records Failed To Request");
                } else {
                    MessageBox.success("Request Created Successfully");
                    that.getView().getModel("ui").setProperty("/showApproveBtn", false);
                    that.getView().getModel("ui").setProperty("/showConfirm", true);
                }

            }).catch(function () {
                oView.setBusy(false);
            });
        }
    });
});